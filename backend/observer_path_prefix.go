package main

import (
 "strings"
 "sort"
)

// verifiedPathPrefixMatch compares the actual Ed25519 public-key prefix
// preserved from a signature-verified ADVERT with a MeshCore route hash.
// SHA-256 pseudonymous node IDs must NEVER be compared to route prefixes.
// If the on-air prefix is shorter than the route hash, identity is unknown.
func verifiedPathPrefixMatch(advertPublicPrefix, routeHash string) bool {
    n:=len(routeHash)
    if n!=2&&n!=4&&n!=6&&n!=8{return false}
    if len(advertPublicPrefix)<n||len(advertPublicPrefix)>8||len(advertPublicPrefix)%2!=0{return false}
    for _,value:=range []string{advertPublicPrefix,routeHash}{
        for _,c:=range value{
            if !(c>='0'&&c<='9'||c>='a'&&c<='f'||c>='A'&&c<='F'){return false}
        }
    }
    return strings.HasPrefix(strings.ToLower(advertPublicPrefix),strings.ToLower(routeHash))
}

// verifiedPathPrefixCouldMatch distinguishes an insufficiently long signed
// public prefix from an actual mismatch. For example, an ADVERT with prefix
// "aa" may be the key addressed by a route token "aabb"; it must block a
// purported unique attribution, but cannot itself prove the longer token.
func verifiedPathPrefixCouldMatch(advertPublicPrefix, routeHash string) bool {
 if verifiedPathPrefixMatch(advertPublicPrefix,routeHash){return true}
 n:=len(routeHash)
 if n!=2 && n!=4 && n!=6 && n!=8{return false}
 p:=len(advertPublicPrefix)
 if p==0 || p>=n || p>6 || p%2!=0 {return false}
 for _,value:=range []string{advertPublicPrefix,routeHash}{
  for _,ch:=range value {
   if !((ch>='0'&&ch<='9')||(ch>='a'&&ch<='f')||(ch>='A'&&ch<='F')) {return false}
  }
 }
 return strings.HasPrefix(strings.ToLower(routeHash),strings.ToLower(advertPublicPrefix))
}

// observedPrefixCollisionGroups evaluates all verified public prefixes as
// potentially overlapping evidence. A 1-byte prefix and a 2-byte extension
// can identify different nodes even though they are not equal strings.
// Count each shortest observable prefix family once to avoid duplicates.
func observedPrefixCollisionGroups(prefixNodes map[string]map[string]bool) []networkCollision {
 prefixes:=make([]string,0,len(prefixNodes))
 for prefix:=range prefixNodes{
  if !verifiedPathPrefixMatch(prefix,prefix){continue}
  prefixes=append(prefixes,prefix)
 }
 sort.Slice(prefixes,func(i,j int)bool{
  if len(prefixes[i])!=len(prefixes[j]){return len(prefixes[i])<len(prefixes[j])}
  return prefixes[i]<prefixes[j]
 })
 groups:=[]networkCollision{}
 for _,prefix:=range prefixes{
  shadowed:=false
  for _,shorter:=range prefixes{
   if len(shorter)>=len(prefix){break}
   if verifiedPathPrefixMatch(prefix,shorter){shadowed=true;break}
  }
  if shadowed{continue}
  members:=map[string]bool{}
  for _,candidate:=range prefixes{
   if !verifiedPathPrefixMatch(prefix,candidate)&&!verifiedPathPrefixMatch(candidate,prefix){continue}
   for id:=range prefixNodes[candidate]{members[id]=true}
  }
  if len(members)<2{continue}
  group:=networkCollision{Prefix:prefix,Nodes:len(members)}
  for id:=range members{group.NodeIDs=append(group.NodeIDs,id)}
  sort.Strings(group.NodeIDs)
  groups=append(groups,group)
 }
 sort.Slice(groups,func(i,j int)bool{return groups[i].Prefix<groups[j].Prefix})
 return groups
}
