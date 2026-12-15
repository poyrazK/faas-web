package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/http/httptrace"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

// The caller cannot choose a URL. Only connect to the dedicated test app.
var validTarget = regexp.MustCompile("^ca-http-[a-f0-9]{10}$")
var wakeHeader = regexp.MustCompile("^(restored|cold|hot)$")

type sample struct {
	Started string `json:"startedUtc"`
	Status  int    `json:"status"`
	Correct bool   `json:"correct"`
	Wake    string `json:"wake"`
	Proto   string `json:"proto"`
	TLS     string `json:"tls"`
	Reused  bool   `json:"reused"`
	Resumed bool   `json:"resumed"`
	DNS     int64  `json:"dnsUs"`
	TCP     int64  `json:"tcpUs"`
	TLSUs   int64  `json:"tlsUs"`
	Sent    int64  `json:"sentAtUs"`
	TTFB    int64  `json:"firstByteUs"`
	Headers int64  `json:"headersUs"`
	Total   int64  `json:"totalUs"`
	Error   string `json:"error,omitempty"`
}

func fresh() *http.Client {
	return &http.Client{
		Timeout:       12 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		Transport:     &http.Transport{DisableKeepAlives: true, DisableCompression: true, ForceAttemptHTTP2: false, TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS12}},
	}
}
func request() sample {
	var r sample
	t := os.Getenv("BENCH_TARGET")
	secret := os.Getenv("BENCH_PASS")
	if !validTarget.MatchString(t) || len(secret) < 32 {
		r.Error = "setup"
		return r
	}
	req, err := http.NewRequest(http.MethodGet, "https://"+t+".gregale.app/", nil)
	if err != nil {
		r.Error = "target"
		return r
	}
	req.SetBasicAuth("probe", secret)
	req.Header.Set("Cache-Control", "no-cache")
	req.Header.Set("User-Agent", "Gregale-Regional-Timing/1.0")
	client := fresh()
	var start, dnsStart, tlsStart time.Time
	sockets := map[string]time.Time{}
	var mu sync.Mutex
	trace := &httptrace.ClientTrace{
		DNSStart: func(httptrace.DNSStartInfo) { mu.Lock(); defer mu.Unlock(); dnsStart = time.Now() },
		DNSDone: func(httptrace.DNSDoneInfo) {
			mu.Lock()
			defer mu.Unlock()
			if !dnsStart.IsZero() {
				r.DNS = time.Since(dnsStart).Microseconds()
			}
		},
		ConnectStart: func(n, a string) { mu.Lock(); defer mu.Unlock(); sockets[n+a] = time.Now() },
		ConnectDone: func(n, a string, e error) {
			mu.Lock()
			defer mu.Unlock()
			if s, ok := sockets[n+a]; ok && e == nil {
				r.TCP = time.Since(s).Microseconds()
			}
		},
		TLSHandshakeStart: func() { mu.Lock(); defer mu.Unlock(); tlsStart = time.Now() },
		TLSHandshakeDone: func(s tls.ConnectionState, e error) {
			mu.Lock()
			defer mu.Unlock()
			if !tlsStart.IsZero() {
				r.TLSUs = time.Since(tlsStart).Microseconds()
			}
			r.TLS = tls.VersionName(s.Version)
			r.Resumed = s.DidResume
		},
		GotConn: func(info httptrace.GotConnInfo) { mu.Lock(); defer mu.Unlock(); r.Reused = info.Reused },
		WroteRequest: func(httptrace.WroteRequestInfo) {
			mu.Lock()
			defer mu.Unlock()
			r.Sent = time.Since(start).Microseconds()
		},
		GotFirstResponseByte: func() { mu.Lock(); defer mu.Unlock(); r.TTFB = time.Since(start).Microseconds() },
	}
	req = req.WithContext(httptrace.WithClientTrace(context.Background(), trace))
	start = time.Now()
	resp, err := client.Do(req)
	headers := time.Since(start)
	if err != nil {
		mu.Lock()
		defer mu.Unlock()
		r.Error = "transport"
		r.Started = start.UTC().Format(time.RFC3339Nano)
		r.Total = headers.Microseconds()
		return r
	}
	body, readErr := io.ReadAll(io.LimitReader(resp.Body, 2048))
	total := time.Since(start)
	resp.Body.Close()
	mu.Lock()
	defer mu.Unlock()
	r.Started = start.UTC().Format(time.RFC3339Nano)
	r.Headers = headers.Microseconds()
	r.Total = total.Microseconds()
	r.Status = resp.StatusCode
	r.Proto = resp.Proto
	if value := resp.Header.Get("X-Faas-Wake"); wakeHeader.MatchString(value) {
		r.Wake = value
	}
	r.Correct = readErr == nil && string(body) == "{\"fixture\":\"idle-http-v1\"}\n"
	if !r.Correct || r.Status != 200 {
		r.Error = "unexpected response"
	}
	return r
}
func measure() map[string]any {
	first := request()
	result := map[string]any{"first": first}
	if first.Correct {
		result["next"] = request()
	}
	return result
}
func location() map[string]string {
	result := map[string]string{}
	resp, err := fresh().Get("https://www.cloudflare.com/cdn-cgi/trace")
	if err != nil {
		result["error"] = "location lookup failed"
		return result
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	for _, line := range strings.Split(string(b), "\n") {
		k, v, ok := strings.Cut(line, "=")
		if ok && (k == "loc" || k == "colo") && len(v) <= 3 {
			result[k] = v
		}
	}
	return result
}
func main() {
	if len(os.Args) == 2 && os.Args[1] == "pair" {
		json.NewEncoder(os.Stdout).Encode(measure())
		return
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, "ok") })
	mux.HandleFunc("GET /geo", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(location())
	})
	mux.HandleFunc("GET /pair", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		json.NewEncoder(w).Encode(measure())
	})
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	s := http.Server{Addr: ":" + port, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	log.Fatal(s.ListenAndServe())
}
