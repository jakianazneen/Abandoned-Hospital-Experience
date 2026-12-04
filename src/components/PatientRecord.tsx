import { useEffect, useRef } from "react";
import gsap from "gsap";
import { RECORDS } from "../data/hospital";
import { closeRecord, useHorrorState } from "./horrorStore";
import { horrorAudio } from "../audio/horrorAudio";

export default function PatientRecord() {
  const id = useHorrorState((s) => s.record);
  const record = id ? RECORDS[id] : null;
  const paperRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<Element | null>(null);

  useEffect(() => {
    if (!record) return;
    lastFocus.current = document.activeElement;
    horrorAudio.play("paper");
    closeRef.current?.focus();
    if (paperRef.current) {
      gsap.fromTo(
        paperRef.current,
        { opacity: 0, y: 40, rotate: -2.5, filter: "blur(6px)" },
        { opacity: 1, y: 0, rotate: -0.6, filter: "blur(0px)", duration: 0.9, ease: "power3.out" }
      );
      gsap.fromTo(
        paperRef.current.querySelectorAll(".record-note"),
        { opacity: 0 },
        { opacity: 1, duration: 0.6, stagger: 0.45, delay: 0.5 }
      );
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRecord();
      if (e.key === "Tab") {
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      (lastFocus.current as HTMLElement | null)?.focus?.();
    };
  }, [record]);

  if (!record) return null;

  return (
    <div className="record-backdrop" role="dialog" aria-modal="true" aria-labelledby="record-title" onClick={closeRecord}>
      <div ref={paperRef} className="record-paper" onClick={(e) => e.stopPropagation()}>
        <div className="record-stain" aria-hidden="true" />
        <header className="record-header">
          <span className="record-inst">St. Agnes Infirmary · Est. 1897</span>
          <h3 id="record-title">{record.heading}</h3>
        </header>
        <dl className="record-fields">
          <div><dt>Patient No.</dt><dd>{record.patientNo}</dd></div>
          <div><dt>Name</dt><dd>{record.name}</dd></div>
          <div><dt>Admitted</dt><dd>{record.admitted}</dd></div>
          <div><dt>Ward</dt><dd>{record.ward}</dd></div>
          <div className="wide"><dt>Diagnosis</dt><dd>{record.diagnosis}</dd></div>
          <div className="wide"><dt>Status</dt><dd className="struck-wrap">{record.status}</dd></div>
        </dl>
        <div className="record-notes">
          <span className="record-notes-title">Physician's notes</span>
          {record.notes.map((n, i) => (
            <p key={i} className="record-note">{n}</p>
          ))}
        </div>
        {record.footnote && <p className="record-footnote">{record.footnote}</p>}
        {record.stamp && <span className="record-stamp" aria-label={`Stamped: ${record.stamp}`}>{record.stamp}</span>}
        <button ref={closeRef} type="button" className="record-close" onClick={closeRecord}>
          Put the record down <kbd>Esc</kbd>
        </button>
      </div>
    </div>
  );
}
