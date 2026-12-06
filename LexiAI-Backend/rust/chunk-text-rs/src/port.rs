//! The Rust port of `ingest_knowledge.py`.
//!
//! Replace each `unimplemented!` with the port of the source function. Return `Err` where
//! the source throws or raises: the caller gets an error there too. After changing a
//! signature, run `rust-anything refresh` to regenerate the bindings. `rust-anything diff` checks
//! behavior against what the source recorded.

#![forbid(unsafe_code)]

/// Port of `chunk_text` (`ingest_knowledge.py:23`).
///
/// `size` defaults to `1800` in the source.
///
/// `overlap` defaults to `200` in the source.
pub fn chunk_text(text: String, size: i64, overlap: i64) -> Result<Vec<String>, String> {
    fn python_whitespace(ch: char) -> bool {
        ch.is_whitespace() || matches!(ch, '\u{001c}'..='\u{001f}')
    }

    let normalized = text.replace("\r\n", "\n");
    let trimmed = normalized.trim_matches(python_whitespace);
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    let step = size
        .checked_sub(overlap)
        .ok_or_else(|| "ValueError: step out of range".to_owned())?;
    if step == 0 {
        return Err("ValueError: range() arg 3 must not be zero".to_owned());
    }
    if step < 0 {
        return Ok(Vec::new());
    }

    // Python string indices count Unicode code points, so keep an equivalent boundary table.
    let chars: Vec<char> = trimmed.chars().collect();
    let mut chunks = Vec::new();
    let mut start = 0usize;
    while start < chars.len() {
        let raw_end = start as i128 + size as i128;
        let end = if raw_end < 0 {
            (chars.len() as i128 + raw_end).clamp(0, chars.len() as i128) as usize
        } else {
            raw_end.min(chars.len() as i128) as usize
        };
        chunks.push(if end > start {
            chars[start..end].iter().collect()
        } else {
            String::new()
        });
        start = start.saturating_add(step as usize);
    }
    Ok(chunks)
}
