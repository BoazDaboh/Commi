package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestAuthorizedAdmin(t *testing.T) {
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer valid" || r.Header.Get("apikey") != "test-key" {
			http.Error(w, "unauthorized", http.StatusUnauthorized)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"email":"admin@example.com","email_confirmed_at":"2026-01-01T00:00:00Z"}`))
	}))
	defer provider.Close()
	t.Setenv("NEXT_PUBLIC_SUPABASE_URL", provider.URL)
	t.Setenv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key")
	for _, test := range []struct {
		name, token, allowed string
		want                 bool
	}{
		{"verified admin", "Bearer valid", "ADMIN@example.com", true},
		{"other user", "Bearer valid", "other@example.com", false},
		{"missing allowlist", "Bearer valid", "", false},
		{"invalid token", "Bearer invalid", "admin@example.com", false},
		{"missing token", "", "admin@example.com", false},
	} {
		t.Run(test.name, func(t *testing.T) {
			t.Setenv("COMMI_ADMIN_EMAILS", test.allowed)
			req := httptest.NewRequest(http.MethodPost, "/communities", nil)
			req.Header.Set("Authorization", test.token)
			if got := authorizedAdmin(req, provider.Client()); got != test.want {
				t.Errorf("authorizedAdmin = %v, want %v", got, test.want)
			}
		})
	}
}
