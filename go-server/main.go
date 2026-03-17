package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"flaneur-ai-wanderlust/handlers"
)

func main() {
	mux := http.NewServeMux()

	// API routes
	mux.HandleFunc("GET /api/itineraries", handlers.GetItineraries)
	mux.HandleFunc("GET /api/itineraries/{id}", handlers.GetItinerary)

	// Health check
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprint(w, `{"status":"ok"}`)
	})

	// Serve the Vite-built frontend from ../dist/public
	distDir := filepath.Join("..", "dist", "public")
	if _, err := os.Stat(distDir); err == nil {
		fs := http.FileServer(http.Dir(distDir))
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			// Serve static files if they exist, otherwise serve index.html for SPA routing
			path := filepath.Join(distDir, r.URL.Path)
			if _, err := os.Stat(path); err == nil && !strings.HasSuffix(r.URL.Path, "/") {
				fs.ServeHTTP(w, r)
				return
			}
			http.ServeFile(w, r, filepath.Join(distDir, "index.html"))
		})
	} else {
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			fmt.Fprint(w, "Frontend not built. Run 'npm run build' first, then start the Go server.")
		})
	}

	// Logging middleware
	handler := loggingMiddleware(mux)

	port := os.Getenv("PORT")
	if port == "" {
		port = "5000"
	}

	log.Printf("Go server listening on http://0.0.0.0:%s", port)
	server := &http.Server{
		Addr:              "0.0.0.0:" + port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
	}
	if err := server.ListenAndServe(); err != nil {
		log.Fatal(err)
	}
}

type responseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (rw *responseWriter) WriteHeader(code int) {
	rw.statusCode = code
	rw.ResponseWriter.WriteHeader(code)
}

func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/api") {
			next.ServeHTTP(w, r)
			return
		}

		start := time.Now()
		rw := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(rw, r)
		duration := time.Since(start)

		logLine := fmt.Sprintf("%s %s %d in %dms", r.Method, r.URL.Path, rw.statusCode, duration.Milliseconds())
		if len(logLine) > 80 {
			logLine = logLine[:79] + "…"
		}
		log.Println(logLine)
	})
}
