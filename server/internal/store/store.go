// Package store keeps shared cases: an opaque, already validated JSON
// document, the hash of its delete key, and when it expires.
package store

import (
	"context"
	"errors"
	"time"
)

var ErrNotFound = errors.New("not found")

type Case struct {
	ID         string
	Doc        []byte
	DeleteHash []byte
	CreatedAt  time.Time
	ExpiresAt  time.Time
}

type Store interface {
	Put(ctx context.Context, s Case) error
	// Get returns ErrNotFound for unknown and for expired cases.
	Get(ctx context.Context, id string, now time.Time) (Case, error)
	Delete(ctx context.Context, id string) error
	DeleteExpired(ctx context.Context, now time.Time) (int64, error)
}
