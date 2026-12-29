//! Speech to phrases: `asr <models folder> <language>` reads 16 kHz mono f32le audio from stdin and writes one JSON
//! line per sentence, `{"start":ms,"end":ms,"text":"..."}`, as soon as it is ready. A book of twenty hours takes no
//! more memory than a minute.

use std::error::Error;
use std::io::{Read, Write};
use std::path::Path;

use serde_json::json;
use tinyasr::{DEFAULT_BEAM, Models, Transcription, Word};

// A second of sound.
const BYTES_AT_ONCE: usize = 16_000 * 4;

fn write_phrase(words: &[Word]) -> std::io::Result<()> {
    let (Some(first), Some(last)) = (words.first(), words.last()) else {
        return Ok(());
    };
    let text = words
        .iter()
        .map(|word| word.text.trim())
        .collect::<Vec<_>>()
        .join(" ");
    let milliseconds = |seconds: f64| (seconds * 1000.0).round() as u64;
    let phrase = json!({ "start": milliseconds(first.start.into()), "end": milliseconds(last.end.into()), "text": text });
    let mut out = std::io::stdout().lock();
    writeln!(out, "{phrase}")?;
    out.flush()
}

fn main() -> Result<(), Box<dyn Error>> {
    let mut args = std::env::args().skip(1);
    let (Some(folder), Some(language)) = (args.next(), args.next()) else {
        return Err("usage: asr <models folder> <language>".into());
    };
    let folder = Path::new(&folder);
    let mut models =
        Models::load_file(folder.join("en-ru-uk.tzf"), folder.join("silero_vad.onnx"))?;
    models.set_threads(std::thread::available_parallelism()?.get().min(4));
    let mut transcription = Transcription::new(&models, &language, DEFAULT_BEAM)?;

    let mut input = std::io::stdin().lock();
    let mut bytes = Vec::with_capacity(BYTES_AT_ONCE);
    loop {
        bytes.clear();
        input
            .by_ref()
            .take(BYTES_AT_ONCE as u64)
            .read_to_end(&mut bytes)?;
        let samples: Vec<f32> = bytes
            .as_chunks::<4>()
            .0
            .iter()
            .map(|sample| f32::from_le_bytes(*sample))
            .collect();
        transcription.push(&samples);
        let ended = bytes.len() < BYTES_AT_ONCE;
        if ended {
            transcription.finish();
        }
        for words in transcription.by_ref() {
            // What was said without a pause is cut into sentences: a chapter may begin in the middle.
            for sentence in
                words.split_inclusive(|word| word.text.trim_end().ends_with(['.', '!', '?', '…']))
            {
                write_phrase(sentence)?;
            }
        }
        if ended {
            return Ok(());
        }
    }
}
