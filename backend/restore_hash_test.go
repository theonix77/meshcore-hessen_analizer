package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"testing"
)

type failingBackupReader struct{}

func (failingBackupReader) Read([]byte) (int, error) { return 0, errors.New("disk read failure") }

func TestCopyVerifiedRestoreSnapshot(t *testing.T) {
	source := bytes.Repeat([]byte("INSERT INTO service_events VALUES (1);\n"), 8)
	digest := sha256.Sum256(source)
	hash := hex.EncodeToString(digest[:])
	cases := []struct {
		name   string
		data   []byte
		length int64
		digest string
		valid  bool
	}{
		{"valid", source, int64(len(source)), hash, true},
		{"modified-content", append([]byte{0x41}, source[1:]...), int64(len(source)), hash, false},
		{"truncated", source[:len(source)-1], int64(len(source)), hash, false},
		{"added", append(append([]byte(nil), source...), 0x21), int64(len(source)), hash, false},
		{"wrong-checksum", source, int64(len(source)), "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", false},
		{"too-small", source, 10, hash, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var snapshot bytes.Buffer
			err := copyVerifiedRestoreSnapshot(&snapshot, bytes.NewReader(tc.data), tc.length, tc.digest)
			if (err == nil) != tc.valid {
				t.Fatalf("accepted=%v want=%v: %v", err == nil, tc.valid, err)
			}
			if tc.valid && !bytes.Equal(snapshot.Bytes(), source) {
				t.Fatal("verified snapshot bytes were altered")
			}
		})
	}
	if err := copyVerifiedRestoreSnapshot(io.Discard, failingBackupReader{}, int64(len(source)), hash); err == nil {
		t.Fatal("failed source read was accepted")
	}
}

type cancelAfterBackupRead struct {
	src    io.Reader
	cancel context.CancelFunc
	done   bool
}

func (r *cancelAfterBackupRead) Read(p []byte) (int, error) {
	n, err := r.src.Read(p)
	if !r.done {
		r.done = true
		r.cancel()
	}
	return n, err
}

func TestCopyVerifiedRestoreSnapshotContextCancellation(t *testing.T) {
	source := bytes.Repeat([]byte("SQL restore contents\n"), 8192)
	checksum := sha256.Sum256(source)
	hash := hex.EncodeToString(checksum[:])
	t.Run("already-cancelled", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		var out bytes.Buffer
		err := copyVerifiedRestoreSnapshotContext(ctx, &out, bytes.NewReader(source), int64(len(source)), hash)
		if !errors.Is(err, context.Canceled) || out.Len() != 0 {
			t.Fatalf("cancelled copy continued: %v / %d bytes", err, out.Len())
		}
	})
	t.Run("cancellation-during-read", func(t *testing.T) {
		ctx, cancel := context.WithCancel(context.Background())
		defer cancel()
		reader := &cancelAfterBackupRead{src: bytes.NewReader(source), cancel: cancel}
		var out bytes.Buffer
		err := copyVerifiedRestoreSnapshotContext(ctx, &out, reader, int64(len(source)), hash)
		if !errors.Is(err, context.Canceled) || reader.done != true {
			t.Fatalf("cancelled copy accepted: %v", err)
		}
	})
	t.Run("large-valid-copy", func(t *testing.T) {
		var out bytes.Buffer
		err := copyVerifiedRestoreSnapshotContext(context.Background(), &out, bytes.NewReader(source), int64(len(source)), hash)
		if err != nil || !bytes.Equal(out.Bytes(), source) {
			t.Fatalf("large valid snapshot rejected: %v", err)
		}
	})
}
