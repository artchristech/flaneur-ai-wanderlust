package handlers

import (
	"encoding/json"
	"net/http"
	"strings"

	"flaneur-ai-wanderlust/data"
	"flaneur-ai-wanderlust/models"
)

// GetItineraries returns all itineraries, with optional search/filter query params.
func GetItineraries(w http.ResponseWriter, r *http.Request) {
	query := strings.ToLower(r.URL.Query().Get("q"))
	duration := r.URL.Query().Get("duration")
	destination := r.URL.Query().Get("destination")

	results := make([]models.Itinerary, 0, len(data.SampleItineraries))
	for _, it := range data.SampleItineraries {
		if !matchesFilters(it, query, duration, destination) {
			continue
		}
		results = append(results, it)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(results)
}

// GetItinerary returns a single itinerary by ID.
func GetItinerary(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")

	for _, it := range data.SampleItineraries {
		if it.ID == id {
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(it)
			return
		}
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusNotFound)
	json.NewEncoder(w).Encode(map[string]string{"message": "Itinerary not found"})
}

func matchesFilters(it models.Itinerary, query, duration, destination string) bool {
	if query != "" {
		titleMatch := strings.Contains(strings.ToLower(it.Title), query)
		destMatch := strings.Contains(strings.ToLower(it.Destination), query)
		highlightMatch := false
		for _, h := range it.Highlights {
			if strings.Contains(strings.ToLower(h), query) {
				highlightMatch = true
				break
			}
		}
		if !titleMatch && !destMatch && !highlightMatch {
			return false
		}
	}

	if duration != "" && !strings.EqualFold(it.Duration, duration) {
		return false
	}

	if destination != "" && !strings.EqualFold(it.Destination, destination) {
		return false
	}

	return true
}
