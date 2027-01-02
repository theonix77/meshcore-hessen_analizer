package main

import (
	"context"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

type networkNode struct {
	ID           string   `json:"id"`
	Prefix       string   `json:"prefix"`
	LastSeen     string   `json:"last_seen"`
	Role         uint8    `json:"role"`
	Observations int      `json:"observations"`
	Observers    int      `json:"observers"`
	FloodAdverts  int      `json:"flood_adverts"`
	DirectAdverts int      `json:"direct_adverts"`
	AverageRSSI  *float64 `json:"average_rssi,omitempty"`
	AverageSNR   *float64 `json:"average_snr,omitempty"`
	Name         string   `json:"name,omitempty"`
	Latitude     *float64 `json:"latitude,omitempty"`
	Longitude    *float64 `json:"longitude,omitempty"`
	ClockDriftSeconds *int64 `json:"clock_drift_seconds,omitempty"`
	ClockCheckedAt     string `json:"clock_checked_at,omitempty"`
}
type networkEdge struct {
	From         string `json:"from"`
	To           string `json:"to"`
	Observations int    `json:"observations"`
	LastSeen     string `json:"last_seen"`
	Evidence      string `json:"evidence"`
	FromNodeID    string `json:"from_node_id,omitempty"`
	ToNodeID      string `json:"to_node_id,omitempty"`
	FromAmbiguous bool   `json:"from_ambiguous"`
	ToAmbiguous   bool   `json:"to_ambiguous"`
}
type networkRoute struct {
	Path         []string `json:"path"`
	HashSize     *uint8   `json:"hash_size,omitempty"`
	PacketType   *uint8   `json:"packet_type,omitempty"`
	RouteType    *uint8   `json:"route_type,omitempty"`
	Observations int      `json:"observations"`
	Observers    int      `json:"observers"`
	FirstSeen    string   `json:"first_seen"`
	LastSeen     string   `json:"last_seen"`
	Ambiguous    bool     `json:"ambiguous"`
	Evidence     string   `json:"evidence"`
}
type networkCollision struct {
	Prefix  string   `json:"prefix"`
	Nodes   int      `json:"nodes"`
	NodeIDs []string `json:"node_ids"`
}
type networkStatus struct {
	Observations      int64  `json:"observations"`
	Observers         int64  `json:"observers"`
	BrokerSources     int64  `json:"broker_sources"`
	RecentObservers5M int64  `json:"recent_observers_5m"`
	RecentAdvertNodes int64  `json:"recent_advert_nodes_30m"`
	FirstReception    string `json:"first_reception,omitempty"`
	LastReception     string `json:"last_reception,omitempty"`
	Evidence          string `json:"evidence"`
}
type networkResult struct {
	Source      string             `json:"source"`
	WindowHours int                `json:"window_hours"`
	Nodes       []networkNode      `json:"nodes"`
	Edges       []networkEdge      `json:"edges"`
	Routes      []networkRoute     `json:"routes"`
	Collisions  []networkCollision `json:"collisions"`
	Truncated   bool               `json:"truncated"`
	Status      networkStatus      `json:"status"`
}

func nullIntKey(value sql.NullInt64) string {
	if !value.Valid { return "null" }
	return strconv.FormatInt(value.Int64, 10)
}

func (s *server) observerNetwork(w http.ResponseWriter, r *http.Request, _ adminSession) {
	hours, e := strconv.Atoi(r.URL.Query().Get("hours"))
	if e != nil || hours == 0 {
		hours = 24
	}
	if hours < 1 || hours > 720 {
		http.Error(w, "Zeitraum muss zwischen 1 und 720 Stunden liegen", 400)
		return
	}
	search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
	if len(search) > 64 || strings.ContainsAny(search, "\x00\r\n\t") {
		http.Error(w, "Ungültige Suche", 400)
		return
	}
	role := -1
	if raw := r.URL.Query().Get("role"); raw != "" {
		role, e = strconv.Atoi(raw)
		if e != nil || role < 0 || role > 15 {
			http.Error(w, "Ungültige Rolle", 400)
			return
		}
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	since := time.Now().UTC().Add(-time.Duration(hours) * time.Hour)
	result := networkResult{Source: "authorized_observer_public_metadata", WindowHours: hours, Nodes: []networkNode{}, Edges: []networkEdge{}, Routes: []networkRoute{}, Collisions: []networkCollision{}}
	result.Status.Evidence = "Aktuelle Empfangsaktivität in MariaDB; kein Nachweis, dass ein Observer oder Node online ist."
	var firstReception, lastReception sql.NullTime
	recentAdvertSince := time.Now().UTC().Add(-30 * time.Minute)
	if recentAdvertSince.Before(since) {
		recentAdvertSince = since
	}
	e = s.adminDB().QueryRowContext(ctx, `SELECT COUNT(*),COUNT(DISTINCT observer_id),COUNT(DISTINCT COALESCE(source_id,'')),COUNT(DISTINCT CASE WHEN received_at>=? THEN observer_id END),COUNT(DISTINCT CASE WHEN received_at>=? AND advert_verified=TRUE THEN advert_node_hash END),MIN(received_at),MAX(received_at) FROM observer_observations WHERE received_at>=?`, time.Now().UTC().Add(-5*time.Minute), recentAdvertSince, since).Scan(&result.Status.Observations, &result.Status.Observers, &result.Status.BrokerSources, &result.Status.RecentObservers5M, &result.Status.RecentAdvertNodes, &firstReception, &lastReception)
	if e != nil {
		http.Error(w, "Netzstatus nicht verfügbar", 503)
		return
	}
	if firstReception.Valid {
		result.Status.FirstReception = firstReception.Time.UTC().Format(time.RFC3339Nano)
	}
	if lastReception.Valid {
		result.Status.LastReception = lastReception.Time.UTC().Format(time.RFC3339Nano)
	}
	query := `SELECT HEX(o.advert_node_hash),
 COALESCE((SELECT HEX(x.advert_prefix) FROM observer_observations x
  WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE
  AND x.advert_prefix IS NOT NULL AND x.received_at>=?
  ORDER BY OCTET_LENGTH(x.advert_prefix) DESC,x.received_at DESC LIMIT 1),''),
 COALESCE((SELECT CASE WHEN x.advert_role BETWEEN 0 AND 255 THEN x.advert_role ELSE 255 END
  FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE
  AND x.received_at>=? ORDER BY x.received_at DESC LIMIT 1),255),
 COUNT(*),COUNT(DISTINCT o.observer_id),SUM(CASE WHEN o.route_type IN (0,1) THEN 1 ELSE 0 END),SUM(CASE WHEN o.route_type IN (2,3) THEN 1 ELSE 0 END),MAX(o.received_at),AVG(o.rssi),AVG(o.snr),
 (SELECT x.advert_name FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE AND x.advert_name IS NOT NULL AND x.received_at>=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),
 (SELECT x.advert_lat FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE AND x.advert_lat IS NOT NULL AND x.advert_lon IS NOT NULL AND x.received_at>=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),
 (SELECT x.advert_lon FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE AND x.advert_lat IS NOT NULL AND x.advert_lon IS NOT NULL AND x.received_at>=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),
 (SELECT x.advert_clock_drift_seconds FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE AND x.advert_role IN (2,3) AND x.advert_clock_drift_seconds IS NOT NULL AND x.received_at>=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1),
 (SELECT x.received_at FROM observer_observations x WHERE x.advert_node_hash=o.advert_node_hash AND x.advert_verified=TRUE AND x.advert_role IN (2,3) AND x.advert_clock_drift_seconds IS NOT NULL AND x.received_at>=? ORDER BY x.received_at DESC,x.id DESC LIMIT 1)
 FROM observer_observations o WHERE o.received_at>=? AND o.advert_node_hash IS NOT NULL AND o.advert_verified=TRUE`
	args := []any{since,since,since,since,since,since,since,since}
	if role >= 0 {
		query += " AND o.advert_role=?"
		args = append(args, role)
	}
	// Apply search BEFORE limiting the SQL result; filtering only the 500
	// newest rows in Go silently hid older matching public nodes.
	if search != "" {
		// LOCATE treats user-supplied %, _, and ! as literal characters.
		// A SQL LIKE pattern here incorrectly broadened a filtered catalog.
		needle := search
		query += ` AND (
			LOCATE(?,LOWER(HEX(o.advert_node_hash)))>0 OR
			LOCATE(?,LOWER(HEX(o.advert_prefix)))>0 OR
			EXISTS (SELECT 1 FROM observer_observations candidate
				WHERE candidate.advert_node_hash=o.advert_node_hash
				AND candidate.advert_verified=TRUE AND candidate.received_at>=?
				AND LOCATE(?,LOWER(candidate.advert_name))>0)
		)`
		args = append(args, needle, needle, since, needle)
	}
	query += ` GROUP BY o.advert_node_hash ORDER BY MAX(o.received_at) DESC LIMIT 501`
	rows, e := s.adminDB().QueryContext(ctx, query, args...)
	if e != nil {
		http.Error(w, "Netzanalyse nicht verfügbar", 503)
		return
	}
	prefixNodes := map[string]map[string]bool{}
	nodeRowsRead := 0
	for rows.Next() {
		nodeRowsRead++
		if nodeRowsRead > 500 { break }
		var n networkNode
		var last time.Time
		var ar, as sql.NullFloat64
		var name sql.NullString
		var lat, lon sql.NullFloat64
		var drift sql.NullInt64
		var clockChecked sql.NullTime
		if e = rows.Scan(&n.ID, &n.Prefix, &n.Role, &n.Observations, &n.Observers, &n.FloodAdverts, &n.DirectAdverts, &last, &ar, &as, &name, &lat, &lon, &drift, &clockChecked); e != nil {
			break
		}
		if len(n.ID) != 64 {
			e = sql.ErrNoRows
			break
		}
		n.ID = strings.ToLower(n.ID)
		n.Prefix = strings.ToLower(n.Prefix)
		// The SQL role filter limits observations by their advertised role.
		// Display that selected role, not an unrelated newer role for the
		// same pseudonymous identity from the unfiltered metadata subquery.
		if role >= 0 && role <= 15 {
			n.Role = uint8(role)
		}
		n.Name = name.String
		n.LastSeen = last.UTC().Format(time.RFC3339Nano)
		n.AverageRSSI = sqlFloatOrNil(ar)
		n.AverageSNR = sqlFloatOrNil(as)
		n.Latitude = sqlFloatOrNil(lat)
		n.Longitude = sqlFloatOrNil(lon)
		if drift.Valid {
			value := drift.Int64
			n.ClockDriftSeconds = &value
		}
		if clockChecked.Valid {
			n.ClockCheckedAt = clockChecked.Time.UTC().Format(time.RFC3339Nano)
		}
		result.Nodes = append(result.Nodes, n)
		// Every shorter prefix of a verified longer public-key prefix is
		// itself verified; derive only these shorter values, never bytes
		// beyond the authenticated ADVERT data. This keeps 1-byte collision
		// warnings accurate when all nodes announced with 2/3-byte paths.
		for width:=2;width<=len(n.Prefix) && width<=6;width+=2 {
			prefix:=n.Prefix[:width]
			if prefixNodes[prefix]==nil {prefixNodes[prefix]=map[string]bool{}}
			prefixNodes[prefix][n.ID]=true
		}
	}
	scanErr := rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Netzanalyse nicht verfügbar", 503)
		return
	}
	nodeCatalogTruncated := nodeRowsRead > 500
	if nodeCatalogTruncated { result.Truncated = true }
	result.Collisions = observedPrefixCollisionGroups(prefixNodes)
	rows, e = s.adminDB().QueryContext(ctx, `SELECT path_hashes,received_at,hash_size,packet_type,route_type,observer_id FROM observer_observations WHERE received_at>=? AND packet_type<>9 AND trace_tag IS NULL AND path_hashes IS NOT NULL AND JSON_LENGTH(path_hashes)>1 ORDER BY received_at DESC,id DESC LIMIT 5001`, since)
	if e != nil {
		http.Error(w, "Netzanalyse nicht verfügbar", 503)
		return
	}
	type edgeAgg struct {
		count int
		last  time.Time
	}
	type routeAgg struct {
		path []string
		hashSize, packetType, routeType sql.NullInt64
		count int
		first, last time.Time
		observers map[string]bool
	}
	edges := map[string]edgeAgg{}
	routes := map[string]routeAgg{}
	count := 0
	for rows.Next() {
		var raw []byte
		var at time.Time
		var hashSize, packetType, routeType sql.NullInt64
		var observerID string
		if e = rows.Scan(&raw, &at, &hashSize, &packetType, &routeType, &observerID); e != nil {
			break
		}
		count++
		if count>5000 { continue } // The extra row is only a truncation sentinel.
		var path []string
		if json.Unmarshal(raw, &path) != nil {
			continue
		}
		routeKey := strings.Join(path, ">") + "|" + nullIntKey(hashSize) + "|" + nullIntKey(packetType) + "|" + nullIntKey(routeType)
		route := routes[routeKey]
		if route.observers == nil {
			route = routeAgg{path: append([]string(nil), path...), hashSize: hashSize, packetType: packetType, routeType: routeType, first: at, last: at, observers: map[string]bool{}}
		}
		route.count++
		route.observers[observerID] = true
		if at.Before(route.first) { route.first = at }
		if at.After(route.last) { route.last = at }
		routes[routeKey] = route
		for i := 1; i < len(path); i++ {
			from, to := strings.ToLower(path[i-1]), strings.ToLower(path[i])
			if _, x := hex.DecodeString(from); x != nil {
				continue
			}
			if _, x := hex.DecodeString(to); x != nil {
				continue
			}
			key := from + ">" + to
			a := edges[key]
			a.count++
			if at.After(a.last) {
				a.last = at
			}
			edges[key] = a
		}
	}
	scanErr = rows.Err()
	rows.Close()
	if e != nil || scanErr != nil {
		http.Error(w, "Netzanalyse nicht verfügbar", 503)
		return
	}
	// Advert IDs are SHA-256 pseudonyms of public keys, not public keys.
	// Only the separately stored verified on-air public-key prefix can be
	// compared to a radio path hash. An incomplete catalog or an active node
	// filter must never produce a purported unique identity.
	completeNodeCatalog := !nodeCatalogTruncated && search=="" && role<0
	missingPublicPrefix:=false
	for _,node:=range result.Nodes {if node.Prefix=="" {missingPublicPrefix=true;break}}
	for key, a := range edges {
		parts := strings.SplitN(key, ">", 2)
		edge := networkEdge{From: parts[0], To: parts[1], Observations: a.count, LastSeen: a.last.UTC().Format(time.RFC3339Nano), Evidence: "beobachtete Pfadfolge; nur Präfixkandidaten, keine bestätigte direkte Funkverbindung"}
		fromMatches, toMatches := map[string]bool{}, map[string]bool{}
		fromPossible, toPossible := map[string]bool{}, map[string]bool{}
		for _, node := range result.Nodes {
			if verifiedPathPrefixMatch(node.Prefix,edge.From) {fromMatches[node.ID]=true}
			if verifiedPathPrefixMatch(node.Prefix,edge.To) {toMatches[node.ID]=true}
			// A shorter signed public-key prefix might extend to the on-air
			// path token. It is NOT a proven match, but blocks uniqueness.
			if verifiedPathPrefixCouldMatch(node.Prefix,edge.From) {fromPossible[node.ID]=true}
			if verifiedPathPrefixCouldMatch(node.Prefix,edge.To) {toPossible[node.ID]=true}
		}
		for id := range fromMatches {if len(fromPossible)==1&&completeNodeCatalog&&!missingPublicPrefix{edge.FromNodeID=id}}
		for id := range toMatches {if len(toPossible)==1&&completeNodeCatalog&&!missingPublicPrefix{edge.ToNodeID=id}}
		edge.FromAmbiguous=len(fromPossible)!=1 || len(fromMatches)!=1 || missingPublicPrefix || !completeNodeCatalog
		edge.ToAmbiguous=len(toPossible)!=1 || len(toMatches)!=1 || missingPublicPrefix || !completeNodeCatalog
		result.Edges = append(result.Edges, edge)
	}
	for _, aggregate := range routes {
		route := networkRoute{Path: aggregate.path, HashSize: sqlByteOrNil(aggregate.hashSize), PacketType: sqlByteOrNil(aggregate.packetType), RouteType: sqlByteOrNil(aggregate.routeType), Observations: aggregate.count, Observers: len(aggregate.observers), FirstSeen: aggregate.first.UTC().Format(time.RFC3339Nano), LastSeen: aggregate.last.UTC().Format(time.RFC3339Nano), Evidence: "Gruppierte öffentliche Pfadfolge aus tatsächlichen Empfangszeilen; kein Sende-, Link- oder Zustellbeleg."}
		for _, token := range route.Path {
			possible,proven := map[string]bool{},map[string]bool{}
			for _, node := range result.Nodes {
				if verifiedPathPrefixCouldMatch(node.Prefix,token) {possible[node.ID]=true}
				if verifiedPathPrefixMatch(node.Prefix,token) {proven[node.ID]=true}
			}
			// One merely possible short-prefix candidate is still not
			// a proven full on-air route-hash match.
			if len(possible)!=1 || len(proven)!=1 || missingPublicPrefix || !completeNodeCatalog {
				route.Ambiguous=true
				break
			}
		}
		result.Routes = append(result.Routes, route)
	}
	sort.Slice(result.Routes, func(i, j int) bool {
		if result.Routes[i].Observations == result.Routes[j].Observations { return result.Routes[i].LastSeen > result.Routes[j].LastSeen }
		return result.Routes[i].Observations > result.Routes[j].Observations
	})
	if len(result.Routes) > 200 {
		result.Routes = result.Routes[:200]
		result.Truncated = true
	}
	sort.Slice(result.Edges, func(i, j int) bool { return result.Edges[i].Observations > result.Edges[j].Observations })
	if len(result.Edges) > 500 {
		result.Edges = result.Edges[:500]
		result.Truncated = true
	}
	if count > 5000 {
		result.Truncated = true
	}
	writeJSON(w, result)
}
