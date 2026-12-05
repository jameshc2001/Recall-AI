interface Props {
  question: string;
  answer: string;
  isFlipped: boolean;
  onFlip: () => void;
}

// Both faces sit in the same grid cell ([grid-area:1/1]) instead of being
// absolutely positioned, so the cell — and therefore the card — is as tall as
// the TALLER face. The card grows to fit long text on either side and keeps the
// same size when flipped. The min-height preserves the original card size for
// short text.
export default function FlashCard({ question, answer, isFlipped, onFlip }: Props) {
  return (
    <div
      className="w-full max-w-lg mx-auto cursor-pointer [perspective:1000px]"
      onClick={onFlip}
      data-testid="flashcard"
      data-flipped={isFlipped}
    >
      <div
        className={`grid w-full min-h-[280px] sm:min-h-[260px] transition-transform duration-[250ms] ease-linear [transform-style:preserve-3d] ${
          isFlipped ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        {/* Front — question */}
        <div
          className="[grid-area:1/1] min-w-0 [backface-visibility:hidden] bg-white border border-neutral-200 rounded-2xl flex flex-col justify-center p-3 sm:p-8 shadow-sm dark:bg-neutral-800 dark:border-neutral-700"
          data-testid="flashcard-front"
        >
          <div className="text-center">
            <span className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2 sm:mb-4">Question</span>
            <p className="text-base sm:text-lg text-neutral-800 font-medium leading-relaxed break-words whitespace-pre-line dark:text-neutral-100" data-testid="flashcard-question">{question}</p>
          </div>
        </div>

        {/* Back — answer */}
        <div
          className="[grid-area:1/1] min-w-0 [backface-visibility:hidden] [transform:rotateY(180deg)] bg-neutral-900 dark:bg-neutral-700 rounded-2xl flex flex-col justify-center p-3 sm:p-8 shadow-sm dark:shadow-neutral-900"
          data-testid="flashcard-back"
        >
          <div className="text-center">
            <span className="block text-xs font-medium text-neutral-400 uppercase tracking-wider mb-2 sm:mb-4">Answer</span>
            <p className="text-base sm:text-lg text-white font-medium leading-relaxed break-words whitespace-pre-line" data-testid="flashcard-answer">{answer}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
