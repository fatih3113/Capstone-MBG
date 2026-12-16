import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface RegionComboboxProps {
  id?: string;
  value: string;
  options: string[];
  placeholder: string;
  disabled?: boolean;
  required?: boolean;
  inputClassName?: string;
  onChange: (value: string) => void;
}

/**
 * Dropdown yang bisa langsung diketik untuk memfilter daftar wilayah
 * (mis. mengetik "brebes" otomatis memunculkan "Kabupaten Brebes").
 */
export default function RegionCombobox({
  id,
  value,
  options,
  placeholder,
  disabled = false,
  required = false,
  inputClassName = 'form-input',
  onChange,
}: RegionComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(value);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [value]);

  const trimmed = query.trim().toLowerCase();
  // Saat baru dibuka dengan nilai terpilih, tampilkan semua opsi agar user mudah mengganti
  const isShowingSelected = trimmed === value.trim().toLowerCase() && trimmed !== '';
  const filtered =
    !trimmed || isShowingSelected
      ? options
      : options.filter((opt) => opt.toLowerCase().includes(trimmed));

  return (
    <div ref={wrapRef} className="region-combo">
      <div className="region-combo__control">
        <input
          id={id}
          type="text"
          className={`${inputClassName} region-combo__input`}
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          autoComplete="off"
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onClick={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            const v = e.target.value;
            setQuery(v);
            setOpen(true);
            if (v === '') onChange('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setQuery(value);
            } else if (e.key === 'Enter' && open && filtered.length > 0) {
              e.preventDefault();
              const chosen = filtered[0];
              onChange(chosen);
              setQuery(chosen);
              setOpen(false);
            }
          }}
        />
        <ChevronDown size={16} className="region-combo__icon" />
      </div>

      {open && !disabled && (
        <ul className="region-combo__menu" role="listbox">
          {filtered.length === 0 ? (
            <li className="region-combo__empty">Tidak ditemukan</li>
          ) : (
            filtered.map((opt) => {
              const selected = opt.toLowerCase() === value.trim().toLowerCase();
              return (
                <li
                  key={opt}
                  role="option"
                  aria-selected={selected}
                  className={`region-combo__item${selected ? ' is-selected' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(opt);
                    setQuery(opt);
                    setOpen(false);
                  }}
                >
                  {opt}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
