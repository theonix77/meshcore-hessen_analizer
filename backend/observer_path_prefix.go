package main

import "strings"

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
