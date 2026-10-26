// Package future contains no listeners, device access or public endpoints.
package future

const ObserverEnabled = false
const MQTTEnabled = false
const PiGatewayEnabled = false

type Observation struct {
	Source     string
	ReceivedAt string
	PacketType uint8
}
type PassiveSource interface{ Description() string }
type PiGateway interface{ Description() string }
