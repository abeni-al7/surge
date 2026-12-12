package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"strings"
	"unicode/utf8"
)

// The case document the page shares, mirrored from core/src/share.ts
// (checkShared). It holds one Deployment rewritten by the page with only the
// fields a rollout depends on (no env, args or commands; the image as
// name:tag), the five facts YAML does not carry, and a title. Whoever opens
// the link runs the simulation again. The server checks shape and limits,
// refuses manifests that carry more than those fields, and stores the
// re-encoded struct, so a stored document holds only these fields.

const (
	maxTitle = 120
	maxText  = 20_000
	maxLines = 400
	maxFact  = 3600
)

// leaks matches what toManifest never writes: environment, arguments,
// commands other than its "<command>" placeholder, and credential-looking pairs.
var leaks = regexp.MustCompile(`(?i)\b(?:env|envFrom|valueFrom|secretKeyRef|args):|\b(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*\S`)

// placeholder is how toManifest writes an exec probe or hook.
var placeholder = regexp.MustCompile(`command:\s*\n\s*- <command>`)

type Facts struct {
	Boot   *float64 `json:"boot"`
	Warmup *float64 `json:"warmup"`
	Drain  *float64 `json:"drain"`
	Lag    *float64 `json:"lag"`
	Needs  *float64 `json:"needs"`
}

type Case struct {
	V     int    `json:"v"`
	Title string `json:"title"`
	Text  string `json:"text"`
	Facts Facts  `json:"facts"`
}

var errBadCase = errors.New("bad case")

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadCase, fmt.Sprintf(format, a...))
}

// length counts UTF-16 code units, as JavaScript's String.length does, so the
// limits here match the page's.
func length(s string) int {
	n := 0
	for _, r := range s {
		if r > 0xffff {
			n += 2
		} else {
			n++
		}
	}
	return n
}

func printable(s string, max int) bool {
	if !utf8.ValidString(s) || length(s) > max {
		return false
	}
	for _, r := range s {
		if r < 0x20 && r != '\t' {
			return false
		}
	}
	return true
}

// decodeCase parses and checks a request body, returning the canonical
// encoding to store.
func decodeCase(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var c Case
	if err := dec.Decode(&c); err != nil {
		return nil, bad("not a Surge case")
	}
	if dec.More() {
		return nil, bad("trailing data after the case")
	}
	if err := c.check(); err != nil {
		return nil, err
	}
	return json.Marshal(c)
}

func (c *Case) check() error {
	if c.V != 1 {
		return bad("unknown case version")
	}
	if !printable(c.Title, maxTitle) {
		return bad("the title is too long or has control characters")
	}
	if !utf8.ValidString(c.Text) || length(c.Text) > maxText || strings.TrimSpace(c.Text) == "" {
		return bad("the manifest is empty or too long")
	}
	lines := strings.Split(c.Text, "\n")
	if len(lines) > maxLines {
		return bad("too many lines")
	}
	for _, line := range lines {
		if !printable(line, maxText) {
			return bad("the manifest has control characters")
		}
	}
	rest := placeholder.ReplaceAllString(c.Text, "")
	if leaks.MatchString(rest) || strings.Contains(rest, "command:") {
		return bad("the manifest holds more than rollout fields")
	}
	for name, v := range map[string]*float64{"boot": c.Facts.Boot, "warmup": c.Facts.Warmup, "drain": c.Facts.Drain, "lag": c.Facts.Lag, "needs": c.Facts.Needs} {
		if v == nil || math.IsNaN(*v) || *v < 0 || *v > maxFact {
			return bad("fact %s is missing or out of range", name)
		}
	}
	return nil
}
