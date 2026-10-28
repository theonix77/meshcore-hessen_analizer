// Package future contains only the still-disabled Raspberry-Pi adapter types.
package future

const ObserverEnabledByDefault = false
const MQTTEnabledByDefault = false
const PiGatewayEnabledByDefault = false

type Observation struct {
	Source     string
	ReceivedAt string
	PacketType uint8
}
type PassiveSource interface{ Description() string }
type PiGateway interface{ Description() string }
