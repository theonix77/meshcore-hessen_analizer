package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"strings"
)

// copyVerifiedRestoreSnapshot builds an immutable private SQL snapshot while
// comparing the exact copied bytes to the operator-created manifest.
// A hash is an integrity check, NOT an authenticity signature.
func copyVerifiedRestoreSnapshot(dst io.Writer, src io.Reader, expectedBytes int64, expectedHash string) error {
	return copyVerifiedRestoreSnapshotContext(context.Background(), dst, src, expectedBytes, expectedHash)
}

// The restore timeout must apply to potentially large or slow snapshot copies
// as well as to the subsequent MariaDB subprocess.
type restoreContextReader struct {
	ctx context.Context
	src io.Reader
}

func (r restoreContextReader) Read(p []byte) (int, error) {
	if err := r.ctx.Err(); err != nil {
		return 0, err
	}
	n, err := r.src.Read(p)
	if cancelled := r.ctx.Err(); cancelled != nil {
		return 0, cancelled
	}
	return n, err
}
func copyVerifiedRestoreSnapshotContext(ctx context.Context, dst io.Writer, src io.Reader, expectedBytes int64, expectedHash string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if expectedBytes < 100 || expectedHash == "" || expectedBytes == int64(^uint64(0)>>1) {
		return errors.New("Backup-Manifest hat unzulässige Größe oder Prüfsumme")
	}
	hash := sha256.New()
	copied, err := io.Copy(io.MultiWriter(dst, hash), restoreContextReader{ctx: ctx, src: io.LimitReader(src, expectedBytes+1)})
	if err != nil {
		return err
	}
	if err = ctx.Err(); err != nil {
		return err
	}
	if copied != expectedBytes || !strings.EqualFold(hex.EncodeToString(hash.Sum(nil)), expectedHash) {
		return errors.New("SQL-Backup stimmt nicht mit dem privaten SHA256-Manifest überein")
	}
	return nil
}
