// Why the server refuses. It answers with a code and knows no languages: the words are in app/locales, under "refusals".
type RefusalCode =
   | 'audioNeeded'
   | 'bodyTooBig'
   | 'bookGone'
   | 'bookUnknownToModel'
   | 'broken'
   | 'cardNeedsName'
   | 'deviceGone'
   | 'epubGone'
   | 'epubNeeded'
   | 'fileDamaged'
   | 'fileGone'
   | 'fileTypeUnfit'
   | 'handleLength'
   | 'handleReserved'
   | 'handleShape'
   | 'handleTaken'
   | 'modelBadAnswer'
   | 'modelKeyMissing'
   | 'modelRefused'
   | 'modelSilent'
   | 'movingTooBig'
   | 'movingTooHard'
   | 'movingUnreadable'
   | 'nameTaken'
   | 'notAllowed'
   | 'notFound'
   | 'nothingRead'
   | 'pictureUnfit'
   | 'recordingGone'
   | 'recordingsReplaced'
   | 'signInFirst'
   | 'speechUnrecognized'
   | 'textGone'
   | 'tooManyQuestions'

// values fill the gaps in the words: a file name, a limit.
export interface Reason {
   code: RefusalCode
   values?: Record<string, string | number>
}
