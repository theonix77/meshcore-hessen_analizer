package main

// Called only after a correctly verified Argon2id password, while holding
// the database account row FOR UPDATE until the new challenge is committed.
// An old password must not produce a new OTP after a password/email change.
func sameLoginCredentials(originalEmail,originalHash,lockedEmail,lockedHash string,active bool) bool {
 return active && originalEmail!="" && originalHash!="" &&
  originalEmail==lockedEmail && originalHash==lockedHash
}
