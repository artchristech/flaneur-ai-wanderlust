package models

// Itinerary represents a day trip itinerary.
type Itinerary struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Destination string   `json:"destination"`
	Duration    string   `json:"duration"`
	Highlights  []string `json:"highlights"`
	ImageURL    string   `json:"imageUrl"`
	Rating      float64  `json:"rating"`
	Price       string   `json:"price"`
}
