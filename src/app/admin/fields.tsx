'use client';

import { useId, useState, type ReactNode } from 'react';
import { addPicture } from './actions';
import css from './admin.module.css';

type Field<T> = { label: string; help?: string; value: T; onChange: (value: T) => void };

export function Text({
  label,
  help,
  value,
  onChange,
  type = 'text',
  max,
}: Field<string> & { type?: 'text' | 'url' | 'email'; max?: number }) {
  // web addresses use a plain field, so that "example.com" without https is fine too
  return (
    <label className={css.field}>
      <span>{label}</span>
      <input
        type="text"
        inputMode={type}
        spellCheck={type === 'text'}
        value={value}
        maxLength={max}
        onChange={(e) => onChange(e.target.value)}
      />
      {help && <small>{help}</small>}
    </label>
  );
}

export function Area({ label, help, value, onChange, max }: Field<string> & { max?: number }) {
  return (
    <label className={css.field}>
      <span>{label}</span>
      <textarea rows={3} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      {help && <small>{help}</small>}
    </label>
  );
}

export function Toggle({ label, help, value, onChange }: Field<boolean>) {
  return (
    <label className={css.toggle}>
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {help && <small>{help}</small>}
      </span>
    </label>
  );
}

export function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: Field<T> & { options: { value: T; label: ReactNode }[] }) {
  const name = useId();
  return (
    <fieldset className={css.choice}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);
const YEARS = Array.from({ length: 50 }, (_, i) => String(2035 - i));

/** A month and a year. The month can stay open. */
export function Month({ label, value, onChange, disabled }: Field<string> & { disabled?: boolean }) {
  const [year = '', month = ''] = value.split('-');
  return (
    <fieldset className={css.month} disabled={disabled}>
      <legend>{label}</legend>
      <select
        aria-label={`${label}, month`}
        value={month}
        disabled={!year}
        onChange={(e) => onChange(e.target.value ? `${year}-${e.target.value}` : year)}
      >
        <option value="">Month</option>
        {MONTHS.map((name, i) => (
          <option key={name} value={String(i + 1).padStart(2, '0')}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}, year`}
        value={year}
        onChange={(e) => onChange(e.target.value && month ? `${e.target.value}-${month}` : e.target.value)}
      >
        <option value="">Year</option>
        {YEARS.map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>
    </fieldset>
  );
}

const canvasFile = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.86));

/** Makes a picture small enough for the web, before it leaves this computer. */
async function shrink(file: File, square: boolean) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width: w, height: h } = image;
  const side = Math.min(w, h);
  const [cutW, cutH] = square ? [side, side] : [w, h];
  const scale = Math.min(1, 1200 / cutW, 1600 / cutH);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cutW * scale);
  canvas.height = Math.round(cutH * scale);
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fffaf1';
  g.fillRect(0, 0, canvas.width, canvas.height);
  // a tall portrait keeps its upper part, where the face is
  g.drawImage(image, (w - cutW) / 2, (h - cutH) / 6, cutW, cutH, 0, 0, canvas.width, canvas.height);
  image.close();
  const webp = await canvasFile(canvas, 'image/webp');
  return webp?.type === 'image/webp' ? webp : canvasFile(canvas, 'image/jpeg');
}

export function Picture({
  label,
  help,
  value,
  onChange,
  square = false,
  without,
}: Field<string> & { square?: boolean; without: string }) {
  const [state, setState] = useState('');
  const choose = async (file?: File) => {
    if (!file) return;
    setState('Adding the picture…');
    try {
      const small = await shrink(file, square);
      if (!small) throw new Error();
      const form = new FormData();
      form.set('picture', small);
      const answer = await addPicture(form);
      if ('problem' in answer) return setState(answer.problem);
      onChange(answer.path);
      setState('');
    } catch {
      setState('This picture could not be added. Try a JPG or PNG.');
    }
  };
  return (
    <div className={css.field}>
      <span>{label}</span>
      <div className={css.picture}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className={square ? css.round : undefined} />
        ) : (
          <p>{without}</p>
        )}
        <div>
          <label className={css.button}>
            {value ? 'Choose another' : 'Choose a picture'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {value && (
            <button type="button" onClick={() => onChange('')}>
              Take away
            </button>
          )}
        </div>
      </div>
      <small role="status">{state || help}</small>
    </div>
  );
}

type Item = { id: string; hidden?: boolean };
/** A list where every row opens, moves up and down, and can be hidden or removed. */
export function List<T extends Item>({
  items,
  onChange,
  title,
  note,
  children,
  open,
  empty,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  title: (item: T) => string;
  note?: (item: T) => string;
  children: (item: T, change: (part: Partial<T>) => void) => ReactNode;
  /** The row that was just added. */
  open?: string;
  empty: string;
}) {
  const [asked, setAsked] = useState('');
  const move = (i: number, by: number) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  if (!items.length) return <p className={css.empty}>{empty}</p>;
  return (
    <ul className={css.list}>
      {items.map((item, i) => {
        const name = title(item) || 'No name yet';
        return (
          <li key={item.id} className={item.hidden ? css.hidden : undefined}>
            <details open={item.id === open || undefined}>
              <summary>
                <b>{name}</b>
                <span>{item.hidden ? 'Hidden' : note?.(item)}</span>
              </summary>
              <div className={css.form}>
                {children(item, (part) => onChange(items.map((x) => (x === item ? { ...x, ...part } : x))))}
                <p className={css.actions}>
                  {'hidden' in item && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange(items.map((x) => (x === item ? { ...x, hidden: !x.hidden } : x)))
                      }
                    >
                      {item.hidden ? 'Show on the site' : 'Hide from the site'}
                    </button>
                  )}
                  <button
                    type="button"
                    onBlur={() => setAsked('')}
                    onClick={() =>
                      asked === item.id ? onChange(items.filter((x) => x !== item)) : setAsked(item.id)
                    }
                  >
                    {asked === item.id ? 'Yes, remove it' : 'Remove'}
                  </button>
                </p>
              </div>
            </details>
            <div className={css.order}>
              <button type="button" disabled={!i} onClick={() => move(i, -1)} aria-label={`Move ${name} up`}>
                ↑
              </button>
              <button
                type="button"
                disabled={i === items.length - 1}
                onClick={() => move(i, 1)}
                aria-label={`Move ${name} down`}
              >
                ↓
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
