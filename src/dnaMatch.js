/*
Helpers for the association and notes that record a DNA match.
*/

// The association of `person` that records `match` from the DNA matches
// endpoint, or null if the person data does not contain it
export function matchAssociation(person, match) {
  const association = person?.person_ref_list?.[match?.person_ref_idx]
  if (association?.ref !== match?.handle || association?.rel !== 'DNA') {
    return null
  }
  return association
}

// The handles of the notes attached to `association` that hold segments of
// `match`, each once. Notes reached through a citation are left out, since
// other objects can share them.
export function matchSegmentNoteHandles(association, match) {
  const segmentNotes = new Set(match?.note_handles ?? [])
  return [...new Set(association?.note_list ?? [])].filter(handle =>
    segmentNotes.has(handle)
  )
}

/*
A match summary note holds the figures that a testing company reports when
it publishes no segment data, as `Key: value` lines that the API reads into
`shared_cm`, `num_segments`, `largest_cm` and `cluster`. AncestryDNA is the
usual case: it gives the shared amount and the segment count but has no
chromosome browser.
*/

// The keys written back to the note, and the keys read from it. The API
// accepts more spellings; these are the ones this form produces.
const SUMMARY_FIELDS = [
  {
    name: 'shared_cm',
    key: 'Shared DNA',
    unit: ' cM',
    aliases: [
      'shared dna',
      'shared cm',
      'shared centimorgans',
      'total cm',
      'total shared cm',
      'delat dna',
      'delade cm',
    ],
  },
  {
    name: 'num_segments',
    key: 'Segments',
    unit: '',
    aliases: [
      'segments',
      'shared segments',
      'number of segments',
      'segment',
      'antal segment',
      'delade segment',
    ],
  },
  {
    name: 'largest_cm',
    key: 'Largest segment',
    unit: ' cM',
    aliases: [
      'largest segment',
      'longest segment',
      'largest cm',
      'storsta segment',
      'största segment',
      'langsta segment',
      'längsta segment',
    ],
  },
  {
    name: 'cluster',
    key: 'Cluster',
    unit: '',
    aliases: ['cluster', 'kluster', 'group', 'grupp'],
  },
]

// The field a note key names, or null. The longest alias wins, so that
// "shared segments" is not read as "segments".
function summaryFieldOfKey(key) {
  const cleaned = key
    .trim()
    .toLowerCase()
    .replace(/^[*_\-# ]+|[*_\-# ]+$/g, '')
  let found = null
  for (const field of SUMMARY_FIELDS) {
    for (const alias of field.aliases) {
      if (
        cleaned === alias &&
        (found === null || alias.length > found.length)
      ) {
        found = {name: field.name, length: alias.length}
      }
    }
  }
  return found?.name ?? null
}

// The total shared amount in cM: the value stated in the summary note, or
// else the sum of the segments
export function matchSharedCm(match) {
  if (Number.isFinite(match?.shared_cm) && match.shared_cm > 0) {
    return match.shared_cm
  }
  return (match?.segments ?? []).reduce((sum, seg) => sum + seg.cM, 0)
}

// The number of shared segments, from the summary note or the segments
export function matchNumSegments(match) {
  if (Number.isInteger(match?.num_segments) && match.num_segments > 0) {
    return match.num_segments
  }
  return (match?.segments ?? []).length
}

// The largest shared segment in cM, from the summary note or the segments
export function matchLargestCm(match) {
  if (Number.isFinite(match?.largest_cm) && match.largest_cm > 0) {
    return match.largest_cm
  }
  return (match?.segments ?? []).reduce(
    (largest, seg) => Math.max(largest, seg.cM),
    0
  )
}

// Whether the figures shown come from the summary note rather than from
// segment data, so that the table can say where they are from
export function matchIsFromSummary(match) {
  return (
    !(match?.segments ?? []).length &&
    (Number.isFinite(match?.shared_cm) || Number.isInteger(match?.num_segments))
  )
}

// The summary values of a match, as the edit form holds them
export function matchSummaryValues(match) {
  return {
    shared_cm: match?.shared_cm ?? null,
    num_segments: match?.num_segments ?? null,
    largest_cm: match?.largest_cm ?? null,
    cluster: match?.cluster ?? null,
  }
}

// Whether any summary value is set
export function hasSummaryValues(values) {
  return SUMMARY_FIELDS.some(field => {
    const value = values?.[field.name]
    return value !== null && value !== undefined && `${value}`.trim() !== ''
  })
}

function formatSummaryValue(field, value) {
  const text = `${value}`.trim()
  if (field.unit && /^[\d.,]+$/.test(text)) {
    return `${text}${field.unit}`
  }
  return text
}

/*
The text of the summary note after `values` are written into `previous`.

A line whose key names a field is replaced, and a field with no line yet is
appended, so free text in the note is kept. A field set to nothing has its
line removed. Returns the empty string if nothing is left.
*/
export function summaryNoteText(previous, values) {
  const lines = (previous ?? '').split('\n')
  const written = new Set()
  const kept = []
  for (const line of lines) {
    const colon = line.indexOf(':')
    const name = colon === -1 ? null : summaryFieldOfKey(line.slice(0, colon))
    if (name === null || !(name in values)) {
      kept.push(line)
      continue
    }
    written.add(name)
    const field = SUMMARY_FIELDS.find(f => f.name === name)
    const value = values[name]
    if (value === null || value === undefined || `${value}`.trim() === '') {
      continue // the field was cleared, so its line goes away
    }
    kept.push(`${field.key}: ${formatSummaryValue(field, value)}`)
  }
  for (const field of SUMMARY_FIELDS) {
    if (written.has(field.name) || !(field.name in values)) {
      continue
    }
    const value = values[field.name]
    if (value === null || value === undefined || `${value}`.trim() === '') {
      continue
    }
    kept.push(`${field.key}: ${formatSummaryValue(field, value)}`)
  }
  // drop blank lines left at either end by a removed field
  while (kept.length && kept[0].trim() === '') kept.shift()
  while (kept.length && kept[kept.length - 1].trim() === '') kept.pop()
  return kept.join('\n')
}
