package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

type Community struct {
	ID           int     `json:"id"`
	Name         string  `json:"name"`
	Area         string  `json:"area"`
	Latitude     float64 `json:"latitude"`
	Longitude    float64 `json:"longitude"`
	Source       string  `json:"source"`
	ReviewStatus string  `json:"review_status"`
}

func loadLocalAuthConfig() {
	file, err := os.Open("../.env.local")
	if err != nil {
		file, err = os.Open("../web/.env.local")
	}
	if err != nil {
		return
	}
	defer file.Close()
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		key, value, found := strings.Cut(scanner.Text(), "=")
		if found && (key == "NEXT_PUBLIC_SUPABASE_URL" || key == "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" || key == "COMMI_ADMIN_EMAILS") && os.Getenv(key) == "" {
			_ = os.Setenv(key, strings.Trim(strings.TrimSpace(value), "\"'"))
		}
	}
}

func authorizedAdmin(r *http.Request, client *http.Client) bool {
	url := strings.TrimRight(os.Getenv("NEXT_PUBLIC_SUPABASE_URL"), "/")
	key := os.Getenv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY")
	allowed := os.Getenv("COMMI_ADMIN_EMAILS")
	authorization := r.Header.Get("Authorization")
	if url == "" || key == "" || strings.TrimSpace(allowed) == "" || !strings.HasPrefix(authorization, "Bearer ") {
		return false
	}
	request, err := http.NewRequestWithContext(r.Context(), http.MethodGet, url+"/auth/v1/user", nil)
	if err != nil {
		return false
	}
	request.Header.Set("Authorization", authorization)
	request.Header.Set("apikey", key)
	response, err := client.Do(request)
	if err != nil {
		return false
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return false
	}
	var user struct {
		Email            string `json:"email"`
		EmailConfirmedAt string `json:"email_confirmed_at"`
	}
	if json.NewDecoder(io.LimitReader(response.Body, 8192)).Decode(&user) != nil || user.EmailConfirmedAt == "" {
		return false
	}
	for _, email := range strings.Split(allowed, ",") {
		if strings.EqualFold(strings.TrimSpace(email), strings.TrimSpace(user.Email)) && strings.TrimSpace(email) != "" {
			return true
		}
	}
	return false
}

func main() {
	loadLocalAuthConfig()
	authClient := &http.Client{Timeout: 5 * time.Second}
	// pgx reads PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE.
	if os.Getenv("PGDATABASE") == "" {
		_ = os.Setenv("PGDATABASE", "commi_dev")
	}
	if os.Getenv("PGUSER") == "" {
		_ = os.Setenv("PGUSER", "postgres")
	}
	if os.Getenv("PGHOST") == "" {
		_ = os.Setenv("PGHOST", "127.0.0.1")
	}
	db, err := sql.Open("pgx", "")
	if err != nil {
		log.Fatal("Database configuration error: ", err)
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		log.Fatal("Cannot connect to local PostgreSQL; check connection settings: ", err)
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /communities", func(w http.ResponseWriter, r *http.Request) {
		// This local read-only endpoint is available to the local development frontend.
		if origin := r.Header.Get("Origin"); origin == "http://localhost:3000" || origin == "http://127.0.0.1:3000" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		limit, offset := 200, 0
		if value := r.URL.Query().Get("limit"); value != "" {
			parsed, err := strconv.Atoi(value)
			if err != nil || parsed < 1 || parsed > 200 {
				http.Error(w, "limit must be between 1 and 200", http.StatusBadRequest)
				return
			}
			limit = parsed
		}
		if value := r.URL.Query().Get("offset"); value != "" {
			parsed, err := strconv.Atoi(value)
			if err != nil || parsed < 0 {
				http.Error(w, "offset must be nonnegative", http.StatusBadRequest)
				return
			}
			offset = parsed
		}
		rows, err := db.QueryContext(ctx, `SELECT c.id, c.name, lg.name, c.latitude, c.longitude, c.source, c.review_status FROM communities c JOIN local_governments lg ON lg.id = c.local_government_id ORDER BY lg.name, c.name, c.id LIMIT $1 OFFSET $2`, limit, offset)
		if err != nil {
			log.Printf("Community query failed: %v", err)
			http.Error(w, "Unable to load communities", http.StatusInternalServerError)
			return
		}
		defer rows.Close()
		communities := []Community{}
		for rows.Next() {
			var c Community
			if err := rows.Scan(&c.ID, &c.Name, &c.Area, &c.Latitude, &c.Longitude, &c.Source, &c.ReviewStatus); err != nil {
				log.Printf("Community scan failed: %v", err)
				http.Error(w, "Unable to load communities", http.StatusInternalServerError)
				return
			}
			communities = append(communities, c)
		}
		if err := rows.Err(); err != nil {
			log.Printf("Community read failed: %v", err)
			http.Error(w, "Unable to load communities", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(communities)
	})
	// Browser writes are restricted to the local development frontend and JSON.
	allowedOrigin := func(w http.ResponseWriter, r *http.Request) bool {
		origin := r.Header.Get("Origin")
		if origin != "http://localhost:3000" && origin != "http://127.0.0.1:3000" {
			http.Error(w, "Origin not allowed", http.StatusForbidden)
			return false
		}
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "POST, PUT, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		return true
	}
	mux.HandleFunc("OPTIONS /communities", func(w http.ResponseWriter, r *http.Request) {
		if allowedOrigin(w, r) {
			w.WriteHeader(http.StatusNoContent)
		}
	})
	mux.HandleFunc("OPTIONS /communities/{id}", func(w http.ResponseWriter, r *http.Request) {
		if allowedOrigin(w, r) {
			w.WriteHeader(http.StatusNoContent)
		}
	})
	save := func(w http.ResponseWriter, r *http.Request) {
		if !allowedOrigin(w, r) {
			return
		}
		if !authorizedAdmin(r, authClient) {
			http.Error(w, "Admin authorization required", http.StatusUnauthorized)
			return
		}
		if !strings.HasPrefix(strings.ToLower(r.Header.Get("Content-Type")), "application/json") {
			http.Error(w, "JSON required", http.StatusUnsupportedMediaType)
			return
		}
		var input struct {
			Name      string  `json:"name"`
			Area      string  `json:"area"`
			Latitude  float64 `json:"latitude"`
			Longitude float64 `json:"longitude"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&input); err != nil {
			http.Error(w, "Invalid input", http.StatusBadRequest)
			return
		}
		input.Name = strings.TrimSpace(input.Name)
		input.Area = strings.TrimSpace(input.Area)
		if input.Name == "" || len([]rune(input.Name)) > 80 || input.Area == "" || math.IsNaN(input.Latitude) || math.IsNaN(input.Longitude) || input.Latitude < 6.366684 || input.Latitude > 6.6967964 || input.Longitude < 2.7059846 || input.Longitude > 4.3509056 {
			http.Error(w, "Invalid community details", http.StatusBadRequest)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		var c Community
		if r.Method == http.MethodPost {
			var random [16]byte
			if _, err := rand.Read(random[:]); err != nil {
				http.Error(w, "Unable to create community", 500)
				return
			}
			err := db.QueryRowContext(ctx, `INSERT INTO communities (local_government_id, name, latitude, longitude, source_id, source) SELECT lg.id, $1, $2, $3, $4, 'Manually added' FROM local_governments lg JOIN states s ON s.id=lg.state_id WHERE s.name='Lagos' AND lg.name=$5 RETURNING id, name, latitude, longitude, source, review_status`, input.Name, input.Latitude, input.Longitude, "manual-"+hex.EncodeToString(random[:]), input.Area).Scan(&c.ID, &c.Name, &c.Latitude, &c.Longitude, &c.Source, &c.ReviewStatus)
			if err == sql.ErrNoRows {
				http.Error(w, "Local government not found", 400)
				return
			}
			if err != nil {
				log.Printf("Create community: %v", err)
				http.Error(w, "Unable to save community", 500)
				return
			}
		} else {
			id, err := strconv.Atoi(r.PathValue("id"))
			if err != nil || id < 1 {
				http.Error(w, "Invalid ID", 400)
				return
			}
			err = db.QueryRowContext(ctx, `UPDATE communities c SET local_government_id=lg.id, name=$1, latitude=$2, longitude=$3, review_status='needs_review' FROM local_governments lg JOIN states s ON s.id=lg.state_id WHERE c.id=$4 AND s.name='Lagos' AND lg.name=$5 RETURNING c.id,c.name,c.latitude,c.longitude,c.source,c.review_status`, input.Name, input.Latitude, input.Longitude, id, input.Area).Scan(&c.ID, &c.Name, &c.Latitude, &c.Longitude, &c.Source, &c.ReviewStatus)
			if err == sql.ErrNoRows {
				http.Error(w, "Community or local government not found", 404)
				return
			}
			if err != nil {
				log.Printf("Update community: %v", err)
				http.Error(w, "Unable to save community", 500)
				return
			}
		}
		c.Area = input.Area
		w.Header().Set("Content-Type", "application/json")
		if r.Method == http.MethodPost {
			w.WriteHeader(http.StatusCreated)
		}
		if err := json.NewEncoder(w).Encode(c); err != nil {
			log.Print(fmt.Errorf("write response: %w", err))
		}
	}
	mux.HandleFunc("POST /communities", save)
	mux.HandleFunc("PUT /communities/{id}", save)

	log.Println("API running at http://127.0.0.1:8080")
	log.Fatal(http.ListenAndServe("127.0.0.1:8080", mux))
}
