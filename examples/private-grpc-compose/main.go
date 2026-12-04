package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/health"
	healthpb "google.golang.org/grpc/health/grpc_health_v1"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/wrapperspb"
)

const (
	serviceName = "example.catalog.v1.Catalog"
	lookupRPC   = "/" + serviceName + "/Lookup"
	streamRPC   = "/" + serviceName + "/ListUpdates"
)

type catalogAPI interface {
	lookup(context.Context, *wrapperspb.StringValue) (*wrapperspb.StringValue, error)
}

type catalog struct{}

func (catalog) lookup(_ context.Context, req *wrapperspb.StringValue) (*wrapperspb.StringValue, error) {
	if req.GetValue() != "book" {
		return nil, status.Error(codes.NotFound, "unknown product")
	}
	return wrapperspb.String("catalog:book"), nil
}

var descriptor = grpc.ServiceDesc{
	ServiceName: serviceName,
	HandlerType: (*catalogAPI)(nil),
	Methods: []grpc.MethodDesc{{MethodName: "Lookup", Handler: func(srv any, ctx context.Context, dec func(any) error, interceptor grpc.UnaryServerInterceptor) (any, error) {
		req := new(wrapperspb.StringValue)
		if err := dec(req); err != nil {
			return nil, err
		}
		handle := func(ctx context.Context, req any) (any, error) {
			return srv.(catalogAPI).lookup(ctx, req.(*wrapperspb.StringValue))
		}
		if interceptor == nil {
			return handle(ctx, req)
		}
		return interceptor(ctx, req, &grpc.UnaryServerInfo{Server: srv, FullMethod: lookupRPC}, handle)
	}}},
	Streams: []grpc.StreamDesc{{StreamName: "ListUpdates", ServerStreams: true, Handler: func(_ any, stream grpc.ServerStream) error {
		req := new(wrapperspb.StringValue)
		if err := stream.RecvMsg(req); err != nil {
			return err
		}
		if req.GetValue() != "book" {
			return status.Error(codes.NotFound, "unknown product")
		}
		for _, event := range []string{"listed", "in_stock", "reserved"} {
			if err := stream.SendMsg(wrapperspb.String(event)); err != nil {
				return err
			}
		}
		return nil
	}}},
}

func newCatalogServer() *grpc.Server {
	server := grpc.NewServer()
	server.RegisterService(&descriptor, catalog{})
	h := health.NewServer()
	h.SetServingStatus(serviceName, healthpb.HealthCheckResponse_SERVING)
	healthpb.RegisterHealthServer(server, h)
	return server
}

func gateway(conn *grpc.ClientConn) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /ready", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	mux.HandleFunc("GET /demo", func(w http.ResponseWriter, req *http.Request) {
		ctx, cancel := context.WithTimeout(req.Context(), 15*time.Second)
		defer cancel()
		summary, err := checkCatalog(ctx, conn)
		if err != nil {
			log.Printf("catalog probe failed: %v", err)
			http.Error(w, "catalog unavailable", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(summary); err != nil {
			log.Printf("write response: %v", err)
		}
	})
	return mux
}

type receipt struct {
	Lookup        string   `json:"lookup"`
	Updates       []string `json:"updates"`
	StreamStatus  string   `json:"stream_status"`
	MissingStatus string   `json:"missing_status"`
}

func checkCatalog(ctx context.Context, conn *grpc.ClientConn) (receipt, error) {
	var got receipt
	out := new(wrapperspb.StringValue)
	if err := conn.Invoke(ctx, lookupRPC, wrapperspb.String("book"), out); err != nil {
		return got, fmt.Errorf("lookup: %w", err)
	}
	if out.GetValue() != "catalog:book" {
		return got, fmt.Errorf("unexpected lookup reply")
	}
	got.Lookup = out.GetValue()

	err := conn.Invoke(ctx, lookupRPC, wrapperspb.String("missing"), new(wrapperspb.StringValue))
	if status.Code(err) != codes.NotFound {
		return got, fmt.Errorf("expected NotFound trailers, got %v", err)
	}
	got.MissingStatus = codes.NotFound.String()
	stream, err := conn.NewStream(ctx, &descriptor.Streams[0], streamRPC)
	if err != nil {
		return got, fmt.Errorf("open stream: %w", err)
	}
	if err := stream.SendMsg(wrapperspb.String("book")); err != nil {
		return got, fmt.Errorf("send stream input: %w", err)
	}
	if err := stream.CloseSend(); err != nil {
		return got, fmt.Errorf("close send: %w", err)
	}
	for _, want := range []string{"listed", "in_stock", "reserved"} {
		msg := new(wrapperspb.StringValue)
		if err := stream.RecvMsg(msg); err != nil {
			return got, fmt.Errorf("read %q: %w", want, err)
		}
		if msg.GetValue() != want {
			return got, fmt.Errorf("unexpected stream message")
		}
		got.Updates = append(got.Updates, msg.GetValue())
	}
	if err := stream.RecvMsg(new(wrapperspb.StringValue)); !errors.Is(err, io.EOF) {
		return got, fmt.Errorf("stream did not finish OK: %v", err)
	}
	got.StreamStatus = "OK"
	return got, nil
}

func catalogAddress() (string, error) {
	// The injected URL takes precedence over the local Docker address.
	if bind := os.Getenv("GREGALE_SERVICE_CATALOG_URL"); bind != "" {
		target, ok := strings.CutPrefix(bind, "http://")
		if !ok {
			return "", fmt.Errorf("demo requires an HTTP binding for private H2C")
		}
		if host, port, err := net.SplitHostPort(target); err == nil && host != "" && port != "" && !strings.ContainsAny(host, "/?#@") {
			return target, nil
		}
		return "", fmt.Errorf("expected a host:port in the Gregale catalog binding")
	}
	addr := os.Getenv("CATALOG_GRPC_ADDR")
	if host, port, err := net.SplitHostPort(addr); err == nil && host != "" && port != "" && !strings.ContainsAny(host, "/?#@") {
		return addr, nil
	}
	return "", fmt.Errorf("set CATALOG_GRPC_ADDR to the local Compose host:port")
}

func run(role string) error {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	addr := "0.0.0.0:" + port
	switch role {
	case "catalog":
		l, err := net.Listen("tcp", addr)
		if err != nil {
			return err
		}
		defer l.Close()
		return newCatalogServer().Serve(l)
	case "catalog-health":
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		conn, err := grpc.NewClient(net.JoinHostPort("127.0.0.1", port), grpc.WithTransportCredentials(insecure.NewCredentials()))
		if err != nil {
			return err
		}
		defer conn.Close()
		reply, err := healthpb.NewHealthClient(conn).Check(ctx, &healthpb.HealthCheckRequest{Service: serviceName})
		if err != nil {
			return err
		}
		if reply.GetStatus() != healthpb.HealthCheckResponse_SERVING {
			return fmt.Errorf("catalog is not serving")
		}
		return nil
	case "gateway":
		target, err := catalogAddress()
		if err != nil {
			return err
		}
		conn, err := grpc.NewClient(target, grpc.WithTransportCredentials(insecure.NewCredentials()))
		if err != nil {
			return err
		}
		defer conn.Close()
		server := &http.Server{Addr: addr, Handler: gateway(conn), ReadHeaderTimeout: 5 * time.Second, WriteTimeout: 20 * time.Second}
		return server.ListenAndServe()
	default:
		return fmt.Errorf("unknown role")
	}
}

func main() {
	if len(os.Args) != 2 {
		log.Fatal("usage: demo gateway|catalog|catalog-health")
	}
	if err := run(os.Args[1]); err != nil {
		log.Fatal(err)
	}
}
