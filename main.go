package main

import (
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
)

//go:embed web
var web embed.FS

func main() {
	addr := flag.String("addr", "127.0.0.1:9302", "address to listen on")
	viewport := flag.String("viewport", "", "file to keep the last screen size a page reported, as WxH")
	flag.Parse()
	root, err := fs.Sub(web, "web")
	if err != nil {
		log.Fatal(err)
	}
	files := http.FileServer(http.FS(root))
	http.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	}))
	http.HandleFunc("/viewport", func(w http.ResponseWriter, r *http.Request) {
		width, errW := strconv.Atoi(r.URL.Query().Get("w"))
		height, errH := strconv.Atoi(r.URL.Query().Get("h"))
		if errW != nil || errH != nil || width <= 0 || height <= 0 || width > 10000 || height > 10000 {
			http.Error(w, "w and h are pixel counts", http.StatusBadRequest)
			return
		}
		if !strings.Contains(r.UserAgent(), "HeadlessChrome") {
			log.Printf("viewport %dx%d", width, height)
			if *viewport != "" {
				if err := os.WriteFile(*viewport, []byte(fmt.Sprintf("%dx%d\n", width, height)), 0o644); err != nil {
					log.Printf("viewport: %v", err)
				}
			}
		}
		w.WriteHeader(http.StatusNoContent)
	})
	log.Printf("listening on %s", *addr)
	log.Fatal(http.ListenAndServe(*addr, nil))
}
