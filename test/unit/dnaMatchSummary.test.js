import {describe, it, expect} from 'vitest'

import {
  hasSummaryValues,
  matchIsFromSummary,
  matchLargestCm,
  matchNumSegments,
  matchSharedCm,
  matchSummaryValues,
  summaryNoteText,
} from '../../src/dnaMatch.js'

const SEGMENTS = [{cM: 10}, {cM: 25}, {cM: 5}]

describe('shared amount of a match', () => {
  it('sums the segments when the match has them', () => {
    expect(matchSharedCm({segments: SEGMENTS})).toBe(40)
    expect(matchNumSegments({segments: SEGMENTS})).toBe(3)
    expect(matchLargestCm({segments: SEGMENTS})).toBe(25)
  })

  it('takes the stated figures when there are no segments', () => {
    const match = {
      segments: [],
      shared_cm: 183,
      num_segments: 11,
      largest_cm: 42,
    }
    expect(matchSharedCm(match)).toBe(183)
    expect(matchNumSegments(match)).toBe(11)
    expect(matchLargestCm(match)).toBe(42)
  })

  it('prefers the stated figures over the segments', () => {
    const match = {segments: SEGMENTS, shared_cm: 183, num_segments: 11}
    expect(matchSharedCm(match)).toBe(183)
    expect(matchNumSegments(match)).toBe(11)
    // the largest is not stated, so it comes from the segments
    expect(matchLargestCm(match)).toBe(25)
  })

  it('is zero for a match with neither', () => {
    expect(matchSharedCm({segments: []})).toBe(0)
    expect(matchSharedCm({})).toBe(0)
    expect(matchNumSegments({})).toBe(0)
    expect(matchLargestCm({})).toBe(0)
  })

  it('ignores figures that are not usable', () => {
    expect(matchSharedCm({segments: SEGMENTS, shared_cm: null})).toBe(40)
    expect(matchSharedCm({segments: SEGMENTS, shared_cm: 0})).toBe(40)
    expect(matchNumSegments({segments: SEGMENTS, num_segments: 0})).toBe(3)
  })

  it('reports where the figures come from', () => {
    expect(matchIsFromSummary({segments: [], shared_cm: 46})).toBe(true)
    expect(matchIsFromSummary({segments: SEGMENTS, shared_cm: 46})).toBe(false)
    expect(matchIsFromSummary({segments: []})).toBe(false)
  })
})

describe('summary values of a match', () => {
  it('reads the fields the API returns', () => {
    expect(
      matchSummaryValues({shared_cm: 46, num_segments: 2, cluster: 'B'})
    ).toEqual({
      shared_cm: 46,
      num_segments: 2,
      largest_cm: null,
      cluster: 'B',
    })
  })

  it('tells whether anything is set', () => {
    expect(hasSummaryValues({})).toBe(false)
    expect(hasSummaryValues({shared_cm: null, cluster: ''})).toBe(false)
    expect(hasSummaryValues({cluster: 'A'})).toBe(true)
    expect(hasSummaryValues({shared_cm: 46})).toBe(true)
  })
})

describe('summary note text', () => {
  it('writes the figures into an empty note', () => {
    expect(
      summaryNoteText('', {shared_cm: 183, num_segments: 11, cluster: 'A'})
    ).toBe('Shared DNA: 183 cM\nSegments: 11\nCluster: A')
  })

  it('adds the unit only to a number', () => {
    expect(summaryNoteText('', {shared_cm: 183})).toBe('Shared DNA: 183 cM')
    expect(summaryNoteText('', {cluster: 'A'})).toBe('Cluster: A')
  })

  it('replaces a line in place and keeps free text', () => {
    const before = 'Shared DNA: 183 cM\nCluster: A\nWrote to them 2026-12-20.'
    expect(summaryNoteText(before, {shared_cm: 183, cluster: 'B'})).toBe(
      'Shared DNA: 183 cM\nCluster: B\nWrote to them 2026-12-20.'
    )
  })

  it('removes the line of a field that was cleared', () => {
    const before = 'Shared DNA: 183 cM\nCluster: A'
    expect(summaryNoteText(before, {shared_cm: 183, cluster: ''})).toBe(
      'Shared DNA: 183 cM'
    )
    expect(summaryNoteText(before, {shared_cm: null, cluster: null})).toBe('')
  })

  it('leaves fields it was not given alone', () => {
    const before = 'Shared DNA: 183 cM\nCluster: A'
    expect(summaryNoteText(before, {cluster: 'B'})).toBe(
      'Shared DNA: 183 cM\nCluster: B'
    )
  })

  it('reads the keys the API accepts, case and spelling aside', () => {
    expect(summaryNoteText('delat dna: 46 cM', {shared_cm: 90})).toBe(
      'Shared DNA: 90 cM'
    )
    expect(summaryNoteText('KLUSTER : A', {cluster: 'B'})).toBe('Cluster: B')
  })

  it('does not read "shared segments" as "segments" with a prefix', () => {
    expect(summaryNoteText('Shared segments: 7', {num_segments: 9})).toBe(
      'Segments: 9'
    )
  })

  it('leaves segment data untouched', () => {
    const csv = 'Chromosome,Start,End,cM,SNPs\n1,4309953,26353367,41.24,13440'
    expect(summaryNoteText(csv, {})).toBe(csv)
  })
})
