#!/usr/bin/env bash
# pi-status.sh - quick Raspberry Pi health check
# Usage: chmod +x pi-status.sh && ./pi-status.sh

echo "=== $(hostname) - $(date) ==="

if command -v vcgencmd >/dev/null 2>&1; then
  echo "Temperature : $(vcgencmd measure_temp | cut -d= -f2)"
  throttled=$(vcgencmd get_throttled | cut -d= -f2)
  if [ "$throttled" = "0x0" ]; then
    echo "Throttling  : none"
  else
    echo "Throttling  : $throttled  (check your power supply / cooling)"
  fi
fi

model=$(tr -d '\0' < /proc/device-tree/model 2>/dev/null)
[ -n "$model" ] && echo "Model       : $model"
echo "Uptime      : $(uptime -p)"
echo "Load (1/5/15): $(cut -d' ' -f1-3 /proc/loadavg)"
echo "Memory      : $(free -h | awk '/^Mem:/ {print $3 " used of " $2}')"
echo "Disk (/)    : $(df -h / | awk 'NR==2 {print $3 " used of " $2 " (" $5 ")"}')"
echo "IP address  : $(hostname -I | awk '{print $1}')"
