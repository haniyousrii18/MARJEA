/**
 * Splits one knowledge section into retrieval chunks of roughly 300–500 words with a small overlap, so a fact
 * that straddles a boundary still appears whole in at least one chunk. Pure and deterministic: unit-tested
 * without a database or a model.
 */
export interface ChunkPiece {
  heading: string | null;
  content: string;
}

const WORDS = (s: string) => s.split(/\s+/).filter(Boolean);

export function chunkText(text: string, heading: string | null, targetWords = 400, overlapWords = 50): ChunkPiece[] {
  const words = WORDS(text.trim());
  if (words.length === 0) return [];
  if (words.length <= targetWords) return [{ heading, content: words.join(' ') }];
  const pieces: ChunkPiece[] = [];
  const step = Math.max(1, targetWords - overlapWords);
  for (let start = 0; start < words.length; start += step) {
    const slice = words.slice(start, start + targetWords);
    if (slice.length === 0) break;
    // A tiny tail (a few words) adds noise, not signal: fold it into the previous piece instead.
    if (slice.length < 60 && pieces.length > 0) {
      pieces[pieces.length - 1] = { heading, content: pieces[pieces.length - 1].content + ' ' + slice.join(' ') };
      break;
    }
    pieces.push({ heading, content: slice.join(' ') });
    if (start + targetWords >= words.length) break;
  }
  return pieces;
}

export interface KnowledgeSection {
  heading: string;
  text: string;
}

/** Chunks every section of one source document, keeping the section heading on each piece. */
export function chunkSections(sections: KnowledgeSection[]): ChunkPiece[] {
  const out: ChunkPiece[] = [];
  for (const s of sections) out.push(...chunkText(s.text, s.heading));
  return out;
}
