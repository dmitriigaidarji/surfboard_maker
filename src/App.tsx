import type { ChangeEvent } from 'react'
import { useMemo, useState } from 'react'
import './App.css'
import { SurfboardScene } from './components/SurfboardScene'
import {
  boardPatternDefinitions,
  boardPatternIds,
  calculateBoardMetrics,
  defaultSurfboardParameters,
  ensurePatternColors,
  getDefaultPatternColors,
} from './lib/surfboard'
import type { BoardPattern, SurfboardParameters } from './lib/surfboard'

type NumericKey =
  | 'length'
  | 'maxWidth'
  | 'noseWidth'
  | 'tailWidth'
  | 'thickness'
  | 'rocker'
  | 'railSharpness'
  | 'noseTaperLength'
  | 'finScale'

type NumericControl = {
  key: NumericKey
  label: string
  min: number
  max: number
  step: number
  description?: string
  formatValue?: (value: number) => string
}

const formatLength = (cm: number) => {
  const totalInches = cm / 2.54
  const feet = Math.floor(totalInches / 12)
  const inches = Math.round(totalInches - feet * 12)
  const paddedInches = inches.toString().padStart(2, '0')
  return `${feet}'${paddedInches}"`
}

const formatCentimeters = (value: number, fractionDigits = 1) => `${value.toFixed(fractionDigits)} cm`
const formatPercentage = (value: number) => `${(value * 100).toFixed(1)}%`

const numericControls: NumericControl[] = [
  {
    key: 'length',
    label: 'Board Length',
    min: 150,
    max: 270,
    step: 1,
    description: 'Overall tip-to-tail length.',
    formatValue: (value) => `${formatLength(value)} (${value.toFixed(0)} cm)`,
  },
  {
    key: 'maxWidth',
    label: 'Max Width',
    min: 42,
    max: 58,
    step: 0.5,
    description: 'Widest point across the board.',
    formatValue: (value) => formatCentimeters(value),
  },
  {
    key: 'noseWidth',
    label: 'Nose Width (30cm from tip)',
    min: 25,
    max: 45,
    step: 0.5,
    formatValue: (value) => formatCentimeters(value),
  },
  {
    key: 'noseTaperLength',
    label: 'Nose Taper Length',
    min: 0.02,
    max: 1,
    step: 0.005,
    description: 'Fraction of board length that eases into the nose.',
    formatValue: (value) => formatPercentage(value),
  },
  {
    key: 'tailWidth',
    label: 'Tail Width (30cm from tail)',
    min: 24,
    max: 44,
    step: 0.5,
    formatValue: (value) => formatCentimeters(value),
  },
  {
    key: 'thickness',
    label: 'Thickness',
    min: 4.5,
    max: 8,
    step: 0.1,
    description: 'Maximum thickness through the stringer.',
    formatValue: (value) => formatCentimeters(value),
  },
  {
    key: 'rocker',
    label: 'Rocker',
    min: 2,
    max: 10,
    step: 0.1,
    description: 'Blend of nose and tail rocker.',
    formatValue: (value) => formatCentimeters(value),
  },
  {
    key: 'railSharpness',
    label: 'Rail Sharpness',
    min: 0,
    max: 1,
    step: 0.05,
    description: '0 = soft 50/50 rails, 1 = sharp shortboard rails.',
    formatValue: (value) => value.toFixed(2),
  },
  {
    key: 'finScale',
    label: 'Fin Size',
    min: 0.6,
    max: 1.4,
    step: 0.02,
    description: 'Shrinks or enlarges the overall fin footprint.',
    formatValue: (value) => `${(value * 100).toFixed(0)}%`,
  },
]

const tailShapes: Array<{ value: SurfboardParameters['tailShape']; label: string }> = [
  { value: 'rounded', label: 'Rounded' },
  { value: 'squash', label: 'Squash' },
  { value: 'pin', label: 'Pin' },
  { value: 'fish', label: 'Fish / Swallow' },
]

const finSetups: Array<{ value: SurfboardParameters['finSetup']; label: string }> = [
  { value: 'single', label: 'Single' },
  { value: 'twin', label: 'Twin' },
  { value: 'thruster', label: 'Thruster' },
  { value: 'quad', label: 'Quad' },
]

const appearanceModes: Array<{ value: SurfboardParameters['appearance']['kind']; label: string }> = [
  { value: 'solid', label: 'Solid Color' },
  { value: 'pattern', label: 'Pattern' },
]

const patternOptions = boardPatternIds.map((pattern) => ({
  value: pattern,
  label: boardPatternDefinitions[pattern].label,
  description: boardPatternDefinitions[pattern].description,
  colors: boardPatternDefinitions[pattern].colors,
}))

const defaultSolidColor =
  defaultSurfboardParameters.appearance.kind === 'solid'
    ? defaultSurfboardParameters.appearance.color
    : '#f5e0b8'

const presets: Array<{
  label: string
  params: Partial<SurfboardParameters>
  notes: string
}> = [
    {
      label: 'Performance Shortboard',
      notes: 'Responsive everyday shortboard.',
      params: {
        length: 180,
        maxWidth: 47,
        noseWidth: 33,
        tailWidth: 31,
        thickness: 6,
        rocker: 7.2,
        railSharpness: 0.75,
        tailShape: 'squash',
        finSetup: 'thruster',
      },
    },
    {
      label: 'Fish / Twin',
      notes: 'Fast and skatey for smaller surf.',
      params: {
        length: 168,
        maxWidth: 53,
        noseWidth: 39,
        tailWidth: 41,
        thickness: 7,
        rocker: 4.2,
      railSharpness: 0.35,
      tailShape: 'fish',
      finSetup: 'twin',
    },
  },
    {
      label: 'Mid-Length',
      notes: 'Glide and trim with plenty of paddle power.',
      params: {
        length: 205,
        maxWidth: 52,
        noseWidth: 37,
        tailWidth: 36,
        thickness: 6.6,
        rocker: 5.1,
        railSharpness: 0.45,
        tailShape: 'rounded',
        finSetup: 'single',
      },
    },
  ]

const App = () => {
  const [params, setParams] = useState<SurfboardParameters>({ ...defaultSurfboardParameters })

  const metrics = useMemo(() => calculateBoardMetrics(params), [params])
  const patternPalette =
    params.appearance.kind === 'pattern'
      ? ensurePatternColors(params.appearance.pattern, params.appearance.colors)
      : null

  const handleNumericChange = (key: NumericKey) => (event: ChangeEvent<HTMLInputElement>) => {
    const numericValue = Number.parseFloat(event.currentTarget.value)
    setParams((previous) => ({ ...previous, [key]: Number.isNaN(numericValue) ? previous[key] : numericValue }))
  }

  const handleSelectChange = <K extends 'tailShape' | 'finSetup'>(key: K) =>
    (event: ChangeEvent<HTMLSelectElement>) => {
      const value = event.currentTarget.value as SurfboardParameters[K]
      setParams((previous) => ({ ...previous, [key]: value }))
    }

  const handleAppearanceModeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextKind = event.currentTarget.value as SurfboardParameters['appearance']['kind']
    setParams((previous) => {
      if (previous.appearance.kind === nextKind) {
        return previous
      }
      if (nextKind === 'solid') {
        const color = previous.appearance.kind === 'solid' ? previous.appearance.color : defaultSolidColor
        return { ...previous, appearance: { kind: 'solid', color } }
      }

      const fallbackPattern = boardPatternIds[0]
      const pattern = previous.appearance.kind === 'pattern' ? previous.appearance.pattern : fallbackPattern
      const colors =
        previous.appearance.kind === 'pattern'
          ? ensurePatternColors(pattern, previous.appearance.colors)
          : getDefaultPatternColors(pattern)
      return { ...previous, appearance: { kind: 'pattern', pattern, colors } }
    })
  }

  const handleSolidColorChange = (event: ChangeEvent<HTMLInputElement>) => {
    const color = event.currentTarget.value
    setParams((previous) => {
      if (previous.appearance.kind !== 'solid') {
        return previous
      }
      return { ...previous, appearance: { kind: 'solid', color } }
    })
  }

  const handlePatternChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const pattern = event.currentTarget.value as BoardPattern
    setParams((previous) => {
      if (previous.appearance.kind !== 'pattern') {
        return previous
      }
      return {
        ...previous,
        appearance: {
          kind: 'pattern',
          pattern,
          colors: getDefaultPatternColors(pattern),
        },
      }
    })
  }

  const handlePatternColorChange = (colorKey: string) => (event: ChangeEvent<HTMLInputElement>) => {
    const color = event.currentTarget.value
    setParams((previous) => {
      if (previous.appearance.kind !== 'pattern') {
        return previous
      }
      return {
        ...previous,
        appearance: {
          ...previous.appearance,
          colors: { ...previous.appearance.colors, [colorKey]: color },
        },
      }
    })
  }

  const handleFinColorChange = (event: ChangeEvent<HTMLInputElement>) => {
    const color = event.currentTarget.value
    setParams((previous) => ({ ...previous, finColor: color }))
  }

  const applyPreset = (preset: (typeof presets)[number]) => () => {
    setParams((previous) => ({ ...previous, ...preset.params }))
  }

  return (
    <div className="app">
      <header className="app__header">
        <div>
          <h1>Surfboard Studio</h1>
          <p>Dial in your dimensions, view a real-time 3D shape, and prep the file for ordering.</p>
        </div>
      </header>
      <main className="app__layout">
        <section className="panel panel--controls">
          <h2>Board Specs</h2>
          <div className="preset-grid">
            {presets.map((preset) => (
              <button type="button" key={preset.label} onClick={applyPreset(preset)}>
                <strong>{preset.label}</strong>
                <span>{preset.notes}</span>
              </button>
            ))}
          </div>
          <div className="control-group">
            {numericControls.map((control) => (
              <label key={control.key} className="control">
                <div className="control__header">
                  <span>{control.label}</span>
                  <span className="control__value">
                    {control.formatValue ? control.formatValue(params[control.key]) : params[control.key].toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  value={params[control.key]}
                  onChange={handleNumericChange(control.key)}
                />
                {control.description ? <small>{control.description}</small> : null}
              </label>
            ))}
          </div>
          <div className="select-row">
            <label className="select-row__field">
              <span>Tail Shape</span>
              <select value={params.tailShape} onChange={handleSelectChange('tailShape')}>
                {tailShapes.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-row__field">
              <span>Fin Setup</span>
              <select value={params.finSetup} onChange={handleSelectChange('finSetup')}>
                {finSetups.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <section className="appearance">
            <h3>Board Finish</h3>
            <label className="select-row__field">
              <span>Style</span>
              <select value={params.appearance.kind} onChange={handleAppearanceModeChange}>
                {appearanceModes.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {params.appearance.kind === 'solid' ? (
              <div className="appearance__selector">
                <label>
                  <span>Color</span>
                  <input
                    type="color"
                    aria-label="Board color"
                    value={params.appearance.color}
                    onChange={handleSolidColorChange}
                  />
                </label>
              </div>
            ) : (
              <div className="appearance__selector">
                <label>
                  <span>Pattern</span>
                  <select value={params.appearance.pattern} onChange={handlePatternChange}>
                    {patternOptions.map(({ value, label, description }) => (
                      <option key={value} value={value}>
                        {`${label} — ${description}`}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="appearance__colors">
                  {patternPalette
                    ? boardPatternDefinitions[params.appearance.pattern].colors.map(({ key, label }) => (
                      <label key={key}>
                        <span>{label}</span>
                        <input
                          type="color"
                          value={patternPalette[key]}
                          onChange={handlePatternColorChange(key)}
                        />
                      </label>
                    ))
                    : null}
                </div>
              </div>
            )}
          </section>
          <section className="appearance">
            <h3>Fin Finish</h3>
            <div className="appearance__selector">
              <label>
                <span>Color</span>
                <input type="color" value={params.finColor} onChange={handleFinColorChange} />
              </label>
            </div>
          </section>
          <section className="metrics">
            <h3>Quick Metrics</h3>
            <dl>
              <div>
                <dt>Volume</dt>
                <dd>{metrics.volumeLiters.toFixed(1)} L</dd>
              </div>
              <div>
                <dt>Plan Area</dt>
                <dd>{(metrics.outlineAreaSquareMeters * 10.764).toFixed(2)} ft²</dd>
              </div>
              <div>
                <dt>Stringer Length</dt>
                <dd>{formatLength(params.length)}</dd>
              </div>
            </dl>
          </section>
        </section>
        <section className="panel panel--viewer">
          <SurfboardScene params={params} />
        </section>
      </main>
    </div>
  )
}

export default App
