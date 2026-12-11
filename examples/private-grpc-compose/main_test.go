package main

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

func TestGatewayUsesPrivateCatalogOverTCP(t *testing.T) {
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	server := newCatalogServer()
	go func() { _ = server.Serve(listener) }()
	t.Cleanup(server.Stop)

	t.Setenv("GREGALE_SERVICE_CATALOG_URL", "http://"+listener.Addr().String())
	t.Setenv("CATALOG_GRPC_ADDR", "unused.invalid:8080")
	addr, err := catalogAddress()
	if err != nil {
		t.Fatal(err)
	}
	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close() })

	web := httptest.NewServer(gateway(conn))
	t.Cleanup(web.Close)
	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Get(web.URL + "/demo")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("got status %d, want 200", resp.StatusCode)
	}
	var got receipt
	if err := json.NewDecoder(resp.Body).Decode(&got); err != nil {
		t.Fatal(err)
	}
	want := receipt{
		Lookup:        "catalog:book",
		Updates:       []string{"listed", "in_stock", "reserved"},
		StreamStatus:  "OK",
		MissingStatus: "NotFound",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}

	// Force a real connection failure. /ready only proves that the HTTP gateway
	// started; /demo must fail rather than returning a canned success receipt.
	server.Stop()
	resp, err = client.Get(web.URL + "/demo")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusBadGateway {
		t.Fatalf("offline catalog: got status %d, want 502", resp.StatusCode)
	}
}

func TestCatalogAddressDoesNotDowngradeHTTPSOrFallBack(t *testing.T) {
	t.Setenv("CATALOG_GRPC_ADDR", "catalog:8080")
	t.Setenv("GREGALE_SERVICE_CATALOG_URL", "https://catalog.internal")
	if _, err := catalogAddress(); err == nil {
		t.Fatal("unexpected HTTP fallback for HTTPS binding")
	}
	t.Setenv("GREGALE_SERVICE_CATALOG_URL", "")
	addr, err := catalogAddress()
	if err != nil || addr != "catalog:8080" {
		t.Fatalf("local fallback: got %q, %v", addr, err)
	}
}
