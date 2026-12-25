'use client';

import { useEffect, useRef, useState } from 'react';

export interface UpcomingAlertStop {
  stationCode: string;
  stationName: string;
  etaText?: string | null;
}

interface RailSmartExtrasProps {
  trainNumber: string;
  upcomingStops: readonly UpcomingAlertStop[];
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function RailSmartExtras({ trainNumber, upcomingStops }: RailSmartExtrasProps) {
  const [targetCode, setTargetCode] = useState<string>(upcomingStops[0]?.stationCode ?? '');
  const [minutesAhead, setMinutesAhead] = useState<number>(15);
  const [alarmActive, setAlarmActive] = useState<boolean>(false);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [alarmStatus, setAlarmStatus] = useState<string>('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (upcomingStops.length > 0 && !upcomingStops.some((s) => s.stationCode === targetCode)) {
      setTargetCode(upcomingStops[0]!.stationCode);
    }
  }, [upcomingStops, targetCode]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  function startStationReminder(e: React.FormEvent) {
    e.preventDefault();
    if (timerRef.current !== null) window.clearInterval(timerRef.current);

    const mins = Math.max(1, Math.min(240, Math.round(minutesAhead)));
    const totalSec = mins * 60;
    const targetStop = upcomingStops.find((s) => s.stationCode === targetCode);
    const label = targetStop
      ? `${targetStop.stationName} (${targetStop.stationCode})`
      : `Train ${trainNumber}`;

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    setRemainingSec(totalSec);
    setAlarmActive(true);
    setAlarmStatus(`Active reminder for ${label} — keep this tab open.`);

    timerRef.current = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          if (timerRef.current !== null) window.clearInterval(timerRef.current);
          setAlarmActive(false);
          setAlarmStatus(`Wake-up alert! Approaching ${label}.`);
          playGentleChime();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`EasyTrackNow · Train ${trainNumber}`, {
                body: `Approaching ${label} — get ready to deboard.`,
              });
            } catch {
              // Ignore notification fallback errors
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  function cancelReminder() {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    setAlarmActive(false);
    setRemainingSec(0);
    setAlarmStatus('Reminder cancelled.');
  }

  const minsLeft = Math.floor(remainingSec / 60);
  const secsLeft = remainingSec % 60;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', marginBottom: '0.9rem', minWidth: 0, maxWidth: '100%' }}>
      {upcomingStops.length > 0 && (
        <details className="etn-collapse-card">
          <summary className="etn-collapse-summary">
            <div>
              <h3 className="etn-collapse-summary-title">
                Station Wake-Up Alarm {alarmActive ? `(${minsLeft}m ${secsLeft}s)` : ''}
              </h3>
              <p className="etn-collapse-summary-sub">
                Set an in-tab chime &amp; notification before your stop — great for night journeys.
              </p>
            </div>
            <span className="etn-collapse-toggle">
              <span className="etn-collapse-toggle-open">Set ▼</span>
              <span className="etn-collapse-toggle-close">Close ▲</span>
            </span>
          </summary>
          <div className="etn-collapse-body">
            <form onSubmit={startStationReminder} className="etn-planner-form-grid">
              <label className="etn-planner-field">
                <span>My Deboarding Stop</span>
                <select
                  value={targetCode}
                  onChange={(e) => setTargetCode(e.target.value)}
                  aria-label="Select station for wake-up alarm"
                >
                  {upcomingStops.map((s) => (
                    <option key={s.stationCode} value={s.stationCode}>
                      {s.stationCode} — {s.stationName}
                      {s.etaText ? ` (${s.etaText})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="etn-planner-field">
                <span>Remind In (Minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={minutesAhead}
                  onChange={(e) => setMinutesAhead(Number(e.target.value) || 15)}
                />
              </label>
              <div className="etn-planner-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {!alarmActive ? (
                  <button type="submit" className="etn-btn-primary">
                    Start Wake-Up Alarm
                  </button>
                ) : (
                  <button type="button" onClick={cancelReminder} className="etn-btn-primary">
                    Cancel ({minsLeft}m {secsLeft}s)
                  </button>
                )}
              </div>
            </form>
            {alarmStatus && (
              <p style={{ fontSize: '0.78rem', fontWeight: 700, color: '#800020', marginTop: '0.45rem', marginBottom: 0 }}>
                {alarmStatus}
              </p>
            )}
          </div>
        </details>
      )}

      <details className="etn-collapse-card">
        <summary className="etn-collapse-summary">
          <div>
            <h3 className="etn-collapse-summary-title">
              1-Tap Railway Helplines &amp; Safety (139 / RPF)
            </h3>
            <p className="etn-collapse-summary-sub">
              Works offline on your phone — instant dial for Rail Madad, Security &amp; Medical Help.
            </p>
          </div>
          <span className="etn-collapse-toggle">
            <span className="etn-collapse-toggle-open">View ▼</span>
            <span className="etn-collapse-toggle-close">Close ▲</span>
          </span>
        </summary>
        <div className="etn-collapse-body">
          <div className="etn-helpline-grid">
            <a href="tel:139" className="etn-helpline-tile">
              <span className="etn-helpline-num">139</span>
              <span className="etn-helpline-label">Rail Madad &amp; General</span>
              <span className="etn-helpline-sub">All-in-one official helpline</span>
            </a>
            <a href="tel:139" className="etn-helpline-tile">
              <span className="etn-helpline-num">139 · Opt 1</span>
              <span className="etn-helpline-label">Security &amp; Medical</span>
              <span className="etn-helpline-sub">RPF &amp; emergency doctor</span>
            </a>
            <a href="tel:182" className="etn-helpline-tile">
              <span className="etn-helpline-num">182</span>
              <span className="etn-helpline-label">RPF Security Line</span>
              <span className="etn-helpline-sub">Coach safety assistance</span>
            </a>
            <a href="tel:112" className="etn-helpline-tile">
              <span className="etn-helpline-num">112</span>
              <span className="etn-helpline-label">National Emergency</span>
              <span className="etn-helpline-sub">Police / Ambulance India</span>
            </a>
          </div>
        </div>
      </details>
    </div>
  );
}
