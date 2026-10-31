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

func TestObservedPrefixCollisionGroupsIncludeDifferentWidthsWithoutDoubleCounting(t *testing.T){
 catalogue:=map[string]map[string]bool{
  "aa":{"node-one":true},
  "aabb":{"node-two":true},
  "aacc":{"node-three":true},
  "dd":{"unrelated":true},
  "ddee":{"unrelated":true},
 }
 groups:=observedPrefixCollisionGroups(catalogue)
 if len(groups)!=1||groups[0].Prefix!="aa"||groups[0].Nodes!=3{
  t.Fatalf("mixed-width overlaps lost or duplicated: %+v",groups)
 }
 if groups[0].NodeIDs[0]!="node-one"||groups[0].NodeIDs[1]!="node-three"||groups[0].NodeIDs[2]!="node-two"{t.Fatalf("unsorted or incorrect IDs: %+v",groups[0])}
}
