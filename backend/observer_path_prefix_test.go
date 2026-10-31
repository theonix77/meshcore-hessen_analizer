package main

import "testing"

func TestVerifiedPathPrefixMatchDoesNotTreatPseudonymsAsPublicKeys(t *testing.T) {
    cases:=[]struct{prefix,hash string;want bool}{
        {"aabbcc","aa",true},
        {"aabbcc","aabb",true},
        {"aabbcc","aabbcc",true},
        {"aabbcc","aabbccdd",false},
        {"aa","aabb",false},
        {"aabbcc","bb",false},
        {"aabbcc","abc",false},
        {"aabbcc","",false},
        {"aabbcc","zz",false},
        {"AaBbCc","aabb",true},
        {"0123456789abcdef0123456789abcdef","0123",false},
    }
    for _,tc:=range cases{
        if got:=verifiedPathPrefixMatch(tc.prefix,tc.hash);got!=tc.want{
            t.Errorf("prefix=%q hash=%q: got %v want %v",tc.prefix,tc.hash,got,tc.want)
        }
    }
}
