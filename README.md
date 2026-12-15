# Chrono — Clock, Stopwatch & Timer

A beautiful, responsive web application featuring a real-time clock, stopwatch with lap tracking, and a customizable countdown timer. Built with vanilla HTML5, CSS3, and JavaScript.

## Features

### Clock
- Real-time display with smooth updates
- 12-hour and 24-hour format toggle
- Live date display
- Settings persistence

### Stopwatch
- Start, pause, resume, and reset
- Lap time tracking with lap numbers
- Best/worst lap highlighting
- Lap summary (count, total time, best lap)
- Keyboard shortcuts

### Timer
- Countdown timer with circular progress ring
- Preset durations (1, 3, 5, 10, 15, 25, 30, 45, 60 minutes)
- Custom duration input (1–600 minutes)
- Audio alerts: beeps every 30s (5min+), 10s (30s-5min), 2s (last 10s)
- Visual warning state in last 10 seconds
- Completion celebration with triple beep

### General
- Dark and light themes
- Sound on/off toggle with volume control
- Keyboard shortcuts (Space, L, R, 1, 2, 3)
- Fully responsive design
- Accessibility with ARIA live regions
- localStorage settings persistence

## Tech Stack

- HTML5
- CSS3 (CSS Variables, Flexbox, Grid)
- Vanilla JavaScript (ES6+)
- Web Audio API
- localStorage

## Getting Started

1. Clone the repository
2. Open `index.html` in your browser
3. No build step required

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Space | Start/Pause (Stopwatch or Timer) |
| L | Lap (Stopwatch) |
| R | Reset (Stopwatch or Timer) |
| 1 | Switch to Clock |
| 2 | Switch to Stopwatch |
| 3 | Switch to Timer |
| Esc | Close modals |

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 13+
- Edge 80+

## License

MIT
