/**
 * Chrono — Clock, Stopwatch & Timer
 * Vanilla HTML5, CSS3, ES6+
 */

(function () {
    'use strict';

    // ==================== STATE ====================
    const State = {
        mode: 'clock',          // 'clock' | 'stopwatch' | 'timer'
        clockFormat: 24,        // 12 or 24
        soundOn: true,
        theme: 'dark',
        volume: 0.7,

        // Stopwatch
        sw: {
            running: false,
            startTime: 0,
            elapsed: 0,
            laps: [],            // array of lap elapsed ms
            lastLapTime: 0,
            rafId: null,
        },

        // Timer
        timer: {
            totalMs: 5 * 60 * 1000,
            remainingMs: 5 * 60 * 1000,
            running: false,
            startedAt: 0,
            pausedRemaining: 0,
            rafId: null,
            lastBeepSecond: -1,
            warningActive: false,
        },

        elements: {},
        audioCtx: null,
    };

    const STORAGE_KEYS = {
        SETTINGS: 'chrono_settings',
    };

    // ==================== UTILITIES ====================
    const $ = (s) => document.querySelector(s);
    const $$ = (s) => document.querySelectorAll(s);

    function pad(n, w = 2) { return String(n).padStart(w, '0'); }

    function formatTime(ms, showMs = true) {
        const totalSec = Math.floor(ms / 1000);
        const minutes = Math.floor(totalSec / 60);
        const seconds = totalSec % 60;
        const millis = Math.floor((ms % 1000) / 10);
        if (showMs) return `${pad(minutes)}:${pad(seconds)}.${pad(millis)}`;
        return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor((ms % 3600000) / 60000))}:${pad(Math.floor((ms % 60000) / 1000))}`;
    }

    function formatClockTime(date, format) {
        let h = date.getHours();
        let period = '';
        if (format === 12) {
            period = h >= 12 ? 'PM' : 'AM';
            h = h % 12 || 12;
        }
        const m = date.getMinutes();
        const s = date.getSeconds();
        return { time: `${pad(h)}:${pad(m)}:${pad(s)}`, period };
    }

    function formatDate(date) {
        const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        return date.toLocaleDateString(undefined, opts);
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({
                clockFormat: State.clockFormat,
                soundOn: State.soundOn,
                theme: State.theme,
                volume: State.volume,
            }));
        } catch (e) { /* ignore */ }
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            if (raw) {
                const s = JSON.parse(raw);
                if (s.clockFormat) State.clockFormat = s.clockFormat;
                if (typeof s.soundOn === 'boolean') State.soundOn = s.soundOn;
                if (s.theme) State.theme = s.theme;
                if (typeof s.volume === 'number') State.volume = s.volume;
            }
        } catch (e) { /* ignore */ }
        applySettings();
    }

    function applySettings() {
        document.documentElement.setAttribute('data-theme', State.theme);
        document.body.setAttribute('data-sound', State.soundOn ? 'on' : 'off');
        const sel = State.elements.clockFormatSelect;
        if (sel) sel.value = String(State.clockFormat);
        const themeSel = State.elements.themeSelect;
        if (themeSel) themeSel.value = State.theme;
        const vol = State.elements.volumeRange;
        if (vol) vol.value = Math.round(State.volume * 100);
        const note = State.elements.volumeNote;
        if (note) note.textContent = `Volume: ${Math.round(State.volume * 100)}%`;
        const soundBtn = State.elements.soundBtn;
        if (soundBtn) soundBtn.setAttribute('aria-pressed', String(State.soundOn));
    }

    // ==================== AUDIO ====================
    function ensureAudio() {
        if (!State.audioCtx) {
            try {
                State.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {
                State.audioCtx = null;
            }
        }
        return State.audioCtx;
    }

    function beep(freq = 880, duration = 0.15, volume = null) {
        if (!State.soundOn) return;
        const ctx = ensureAudio();
        if (!ctx) return;
        const v = volume === null ? State.volume : volume;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(v * 0.4, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    }

    function playWarningBeep(secondsLeft) {
        // Beeps every 10 sec for 30 sec, every 6 sec for 10, every 3 sec for 5 min
        // We trigger based on second boundaries
        if (secondsLeft <= 5) {
            beep(1200, 0.12);
        } else if (secondsLeft <= 10) {
            if (secondsLeft % 2 === 0) beep(900, 0.12);
        } else if (secondsLeft <= 30) {
            if (secondsLeft % 10 === 0) beep(700, 0.12);
        } else {
            if (secondsLeft % 30 === 0) beep(500, 0.12);
        }
    }

    // ==================== DOM INIT ====================
    function initElements() {
        State.elements = {
            clockTime: $('#clock-time'),
            clockPeriod: $('#clock-period'),
            clockDate: $('#clock-date'),
            clockAnnouncer: $('#clock-announcer'),
            stopwatchTime: $('#stopwatch-time'),
            stopwatchAnnouncer: $('#stopwatch-announcer'),
            swStartBtn: $('#sw-start-btn'),
            swLapBtn: $('#sw-lap-btn'),
            swResetBtn: $('#sw-reset-btn'),
            lapCount: $('#lap-count'),
            lapTotal: $('#lap-total'),
            lapBest: $('#lap-best'),
            lapList: $('#lap-list'),
            lapSummary: $('#lap-summary'),
            timerRemaining: $('#timer-remaining'),
            timerState: $('#timer-state'),
            progressBar: $('#progress-bar'),
            timerAnnouncer: $('#timer-announcer'),
            timerStartBtn: $('#timer-start-btn'),
            timerPresetBtn: $('#timer-preset-btn'),
            timerResetBtn: $('#timer-reset-btn'),
            timerModal: $('#timer-modal'),
            timerModalBackdrop: $('#timer-modal-backdrop'),
            timerModalClose: $('#timer-modal-close'),
            presetGrid: $('#preset-grid'),
            customMinutes: $('#custom-minutes'),
            customSetBtn: $('#custom-set-btn'),
            settingsModal: $('#settings-modal'),
            settingsModalBackdrop: $('#settings-modal-backdrop'),
            settingsModalClose: $('#settings-modal-close'),
            clockFormatSelect: $('#clock-format-select'),
            themeSelect: $('#theme-select'),
            volumeRange: $('#volume-range'),
            volumeNote: $('#volume-note'),
            soundBtn: $('#sound-btn'),
            settingsBtn: $('#settings-btn'),
            toastContainer: $('#toast-container'),
            modeTabs: $$('.mode-tab'),
            panels: $$('.panel'),
        };
    }

    // ==================== MODE SWITCHING ====================
    function setMode(mode) {
        State.mode = mode;
        State.elements.modeTabs.forEach(tab => {
            const isActive = tab.id === `tab-${mode}`;
            tab.setAttribute('aria-selected', String(isActive));
        });
        State.elements.panels.forEach(panel => {
            const isActive = panel.id === `panel-${mode}`;
            panel.setAttribute('aria-hidden', String(!isActive));
            panel.classList.toggle('active', isActive);
        });
        if (mode === 'clock') startClock();
        else stopClock();
        if (mode === 'stopwatch') renderStopwatch();
        if (mode === 'timer') renderTimer();
    }

    // ==================== CLOCK ====================
    let clockInterval = null;
    function startClock() {
        if (clockInterval) return;
        updateClock();
        clockInterval = setInterval(updateClock, 1000);
    }
    function stopClock() {
        if (clockInterval) { clearInterval(clockInterval); clockInterval = null; }
    }
    function updateClock() {
        const now = new Date();
        const { time, period } = formatClockTime(now, State.clockFormat);
        State.elements.clockTime.textContent = time;
        if (State.clockFormat === 12) {
            State.elements.clockPeriod.textContent = period;
            State.elements.clockPeriod.style.display = '';
        } else {
            State.elements.clockPeriod.style.display = 'none';
        }
        State.elements.clockDate.textContent = formatDate(now);
    }

    // ==================== STOPWATCH ====================
    function swStart() {
        if (State.sw.running) {
            // Pause
            State.sw.running = false;
            State.sw.elapsed += performance.now() - State.sw.startTime;
            cancelAnimationFrame(State.sw.rafId);
            updateSwButtons();
            announce('Stopwatch paused');
        } else {
            State.sw.running = true;
            State.sw.startTime = performance.now();
            State.sw.rafId = requestAnimationFrame(swTick);
            updateSwButtons();
            announce('Stopwatch started');
        }
    }

    function swTick() {
        if (!State.sw.running) return;
        const now = performance.now();
        const elapsed = State.sw.elapsed + (now - State.sw.startTime);
        State.elements.stopwatchTime.textContent = formatTime(elapsed);
        State.sw.rafId = requestAnimationFrame(swTick);
    }

    function swLap() {
        if (!State.sw.running) return;
        const now = performance.now();
        const elapsed = State.sw.elapsed + (now - State.sw.startTime);
        const lapTime = elapsed - State.sw.lastLapTime;
        State.sw.laps.push({ lap: State.sw.laps.length + 1, total: elapsed, lapTime });
        State.sw.lastLapTime = elapsed;
        renderLaps();
        announce(`Lap ${State.sw.laps.length}: ${formatTime(lapTime)}`);
    }

    function swReset() {
        State.sw.running = false;
        cancelAnimationFrame(State.sw.rafId);
        State.sw.elapsed = 0;
        State.sw.laps = [];
        State.sw.lastLapTime = 0;
        State.elements.stopwatchTime.textContent = formatTime(0);
        renderLaps();
        updateSwButtons();
        announce('Stopwatch reset');
    }

    function renderLaps() {
        const list = State.elements.lapList;
        list.innerHTML = '';
        if (State.sw.laps.length === 0) {
            State.elements.lapSummary.hidden = true;
            return;
        }
        State.elements.lapSummary.hidden = false;

        // Find best/worst lap times
        const lapTimes = State.sw.laps.map(l => l.lapTime);
        const best = Math.min(...lapTimes);
        const worst = Math.max(...lapTimes);

        State.sw.laps.slice().reverse().forEach(l => {
            const item = document.createElement('div');
            item.className = 'lap-item';
            if (l.lapTime === best && State.sw.laps.length > 1) item.classList.add('best');
            if (l.lapTime === worst && State.sw.laps.length > 1) item.classList.add('worst');
            item.innerHTML = `
                <span class="lap-num">Lap ${l.lap}</span>
                <span class="lap-time">${formatTime(l.lapTime)}</span>
                <span class="lap-diff">${formatTime(l.total)}</span>
            `;
            list.appendChild(item);
        });

        // Summary
        const total = State.sw.running
            ? State.sw.elapsed + (performance.now() - State.sw.startTime)
            : State.sw.elapsed;
        State.elements.lapCount.textContent = State.sw.laps.length;
        State.elements.lapTotal.textContent = formatTime(total);
        State.elements.lapBest.textContent = formatTime(best);
    }

    function updateSwButtons() {
        const { swStartBtn, swLapBtn, swResetBtn } = State.elements;
        if (State.sw.running) {
            swStartBtn.textContent = 'Pause';
            swLapBtn.disabled = false;
            swResetBtn.disabled = true;
        } else if (State.sw.elapsed > 0 || State.sw.laps.length > 0) {
            swStartBtn.textContent = 'Resume';
            swLapBtn.disabled = true;
            swResetBtn.disabled = false;
        } else {
            swStartBtn.textContent = 'Start';
            swLapBtn.disabled = true;
            swResetBtn.disabled = true;
        }
    }

    function renderStopwatch() {
        const elapsed = State.sw.running
            ? State.sw.elapsed + (performance.now() - State.sw.startTime)
            : State.sw.elapsed;
        State.elements.stopwatchTime.textContent = formatTime(elapsed);
        renderLaps();
        updateSwButtons();
    }

    // ==================== TIMER ====================
    const CIRCUMFERENCE = 2 * Math.PI * 104;

    function setTimerDuration(ms) {
        State.timer.totalMs = ms;
        State.timer.remainingMs = ms;
        State.timer.running = false;
        cancelAnimationFrame(State.timer.rafId);
        State.timer.lastBeepSecond = -1;
        State.timer.warningActive = false;
        updateTimerDisplay();
        State.elements.timerPresetBtn.disabled = false;
        State.elements.timerResetBtn.disabled = true;
        State.elements.timerStartBtn.textContent = 'Start';
        State.elements.timerState.textContent = 'Ready';
        announce(`Timer set to ${formatDuration(ms)}`);
    }

    function formatDuration(ms) {
        const totalSec = Math.round(ms / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    }

    function timerStart() {
        if (State.timer.running) {
            // Pause
            State.timer.running = false;
            State.timer.pausedRemaining = State.timer.remainingMs;
            cancelAnimationFrame(State.timer.rafId);
            State.elements.timerStartBtn.textContent = 'Resume';
            State.elements.timerState.textContent = 'Paused';
            announce('Timer paused');
        } else {
            if (State.timer.remainingMs <= 0) {
                State.timer.remainingMs = State.timer.totalMs;
            }
            State.timer.running = true;
            State.timer.startedAt = performance.now();
            State.timer.pausedRemaining = State.timer.remainingMs;
            State.timer.rafId = requestAnimationFrame(timerTick);
            State.elements.timerStartBtn.textContent = 'Pause';
            State.elements.timerState.textContent = 'Running';
            State.elements.timerPresetBtn.disabled = true;
            State.elements.timerResetBtn.disabled = false;
            announce('Timer started');
        }
    }

    function timerTick() {
        if (!State.timer.running) return;
        const now = performance.now();
        const elapsed = now - State.timer.startedAt;
        State.timer.remainingMs = Math.max(0, State.timer.pausedRemaining - elapsed);

        // Beep logic
        const secLeft = Math.ceil(State.timer.remainingMs / 1000);
        if (secLeft !== State.timer.lastBeepSecond) {
            State.timer.lastBeepSecond = secLeft;
            if (State.timer.remainingMs > 0 && secLeft <= 30) {
                playWarningBeep(secLeft);
            }
        }

        // Warning state (last 10 seconds)
        const warning = State.timer.remainingMs <= 10000 && State.timer.remainingMs > 0;
        if (warning !== State.timer.warningActive) {
            State.timer.warningActive = warning;
            State.elements.timerRemaining.classList.toggle('warning', warning);
            State.elements.progressBar.classList.toggle('warning', warning);
            if (warning) announce('Ten seconds remaining');
        }

        updateTimerDisplay();

        if (State.timer.remainingMs <= 0) {
            timerComplete();
            return;
        }
        State.timer.rafId = requestAnimationFrame(timerTick);
    }

    function timerComplete() {
        State.timer.running = false;
        cancelAnimationFrame(State.timer.rafId);
        State.timer.remainingMs = 0;
        updateTimerDisplay();
        State.elements.timerState.textContent = 'Done!';
        State.elements.timerStartBtn.textContent = 'Start';
        State.elements.timerPresetBtn.disabled = false;
        State.elements.timerResetBtn.disabled = false;
        // Completion beeps
        beep(1000, 0.2); setTimeout(() => beep(1000, 0.2), 250); setTimeout(() => beep(1320, 0.3), 500);
        showToast('Timer complete!', 'success');
        announce('Timer complete');
    }

    function timerReset() {
        State.timer.running = false;
        cancelAnimationFrame(State.timer.rafId);
        State.timer.remainingMs = State.timer.totalMs;
        State.timer.warningActive = false;
        State.timer.lastBeepSecond = -1;
        State.elements.timerRemaining.classList.remove('warning');
        State.elements.progressBar.classList.remove('warning');
        updateTimerDisplay();
        State.elements.timerStartBtn.textContent = 'Start';
        State.elements.timerState.textContent = 'Ready';
        State.elements.timerPresetBtn.disabled = false;
        State.elements.timerResetBtn.disabled = true;
        announce('Timer reset');
    }

    function updateTimerDisplay() {
        const ms = State.timer.remainingMs;
        const total = State.timer.totalMs;
        State.elements.timerRemaining.textContent = formatTime(ms, false).slice(3); // MM:SS
        // Actually show MM:SS
        const totalSec = Math.ceil(ms / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        State.elements.timerRemaining.textContent = `${pad(m)}:${pad(s)}`;

        // Progress ring
        const progress = total > 0 ? 1 - (ms / total) : 0;
        const offset = CIRCUMFERENCE * (1 - progress);
        State.elements.progressBar.style.strokeDashoffset = offset;
    }

    function renderTimer() {
        updateTimerDisplay();
    }

    // ==================== MODALS ====================
    function showTimerModal() {
        State.elements.timerModal.classList.remove('hidden');
        State.elements.timerModalClose.focus();
    }
    function hideTimerModal() {
        State.elements.timerModal.classList.add('hidden');
    }
    function showSettingsModal() {
        State.elements.settingsModal.classList.remove('hidden');
        State.elements.settingsModalClose.focus();
    }
    function hideSettingsModal() {
        State.elements.settingsModal.classList.add('hidden');
    }

    // ==================== TOAST ====================
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        State.elements.toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('exiting');
            toast.addEventListener('animationend', () => toast.remove());
        }, 2800);
    }

    function announce(msg) {
        // Send to active announcer
        const announcers = ['#clock-announcer', '#stopwatch-announcer', '#timer-announcer'];
        announcers.forEach(sel => {
            const el = $(sel);
            if (el) el.textContent = msg;
        });
    }

    // ==================== EVENT HANDLERS ====================
    function setupEvents() {
        const E = State.elements;

        // Mode tabs
        E.modeTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const mode = tab.id.replace('tab-', '');
                setMode(mode);
            });
        });

        // Stopwatch
        E.swStartBtn.addEventListener('click', swStart);
        E.swLapBtn.addEventListener('click', swLap);
        E.swResetBtn.addEventListener('click', swReset);

        // Timer
        E.timerStartBtn.addEventListener('click', timerStart);
        E.timerPresetBtn.addEventListener('click', showTimerModal);
        E.timerResetBtn.addEventListener('click', timerReset);

        // Timer modal
        E.timerModalBackdrop.addEventListener('click', hideTimerModal);
        E.timerModalClose.addEventListener('click', hideTimerModal);
        E.presetGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.preset-btn');
            if (!btn) return;
            const mins = parseInt(btn.dataset.minutes, 10);
            setTimerDuration(mins * 60 * 1000);
            hideTimerModal();
            showToast(`Timer set to ${mins} min`, 'info');
        });
        E.customSetBtn.addEventListener('click', () => {
            const v = parseInt(E.customMinutes.value, 10);
            if (!v || v < 1 || v > 600) {
                showToast('Enter 1–600 minutes', 'error');
                return;
            }
            setTimerDuration(v * 60 * 1000);
            hideTimerModal();
            showToast(`Timer set to ${v} min`, 'info');
        });

        // Settings
        E.settingsBtn.addEventListener('click', showSettingsModal);
        E.settingsModalBackdrop.addEventListener('click', hideSettingsModal);
        E.settingsModalClose.addEventListener('click', hideSettingsModal);
        E.clockFormatSelect.addEventListener('change', (e) => {
            State.clockFormat = parseInt(e.target.value, 10);
            saveSettings();
            updateClock();
        });
        E.themeSelect.addEventListener('change', (e) => {
            State.theme = e.target.value;
            saveSettings();
            applySettings();
        });
        E.volumeRange.addEventListener('input', (e) => {
            State.volume = parseInt(e.target.value, 10) / 100;
            E.volumeNote.textContent = `Volume: ${e.target.value}%`;
            saveSettings();
        });

        // Sound toggle
        E.soundBtn.addEventListener('click', () => {
            State.soundOn = !State.soundOn;
            saveSettings();
            applySettings();
            showToast(State.soundOn ? 'Sound on' : 'Sound off', 'info');
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
            if (e.code === 'Space') {
                e.preventDefault();
                if (State.mode === 'stopwatch') swStart();
                else if (State.mode === 'timer') timerStart();
            } else if (e.code === 'KeyL' && State.mode === 'stopwatch') {
                swLap();
            } else if (e.code === 'KeyR' && (State.mode === 'stopwatch' || State.mode === 'timer')) {
                if (State.mode === 'stopwatch') swReset();
                else timerReset();
            } else if (e.code === 'Digit1') setMode('clock');
            else if (e.code === 'Digit2') setMode('stopwatch');
            else if (e.code === 'Digit3') setMode('timer');
        });

        // ESC to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                hideTimerModal();
                hideSettingsModal();
            }
        });
    }

    // ==================== INIT ====================
    function init() {
        initElements();
        loadSettings();
        setupEvents();
        setMode('clock');
        // Default timer 5 min
        setTimerDuration(5 * 60 * 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
