import type { HrSurveyAnswerInput, HrSurveyQuestionDto } from "@/types/hr";

/**
 * Bir takip sorusunun koşullu görünürlüğünü değerlendirir.
 * Koşul yoksa her zaman true döner.
 */
export function isSurveyQuestionVisible(
  question: HrSurveyQuestionDto,
  allQuestions: HrSurveyQuestionDto[],
  answersByQuestionId: Record<string, HrSurveyAnswerInput>,
): boolean {
  if (
    question.conditionQuestionSortOrder === null ||
    question.conditionOperator === null ||
    question.conditionValue === null
  ) {
    return true;
  }

  const refQuestion = allQuestions.find(
    (q) => q.sortOrder === question.conditionQuestionSortOrder,
  );
  if (!refQuestion) return false;

  const refAnswer = answersByQuestionId[refQuestion.id];
  if (!refAnswer) return false;

  const targetRaw = question.conditionValue.trim();
  const targetNum = Number(targetRaw);

  switch (question.conditionOperator) {
    case "Equals":
      if (refAnswer.numericValue !== null && refAnswer.numericValue !== undefined) {
        return refAnswer.numericValue === targetNum;
      }
      if (refAnswer.selectedOptions?.length) {
        return refAnswer.selectedOptions.includes(targetRaw);
      }
      return (refAnswer.answerText ?? "").trim() === targetRaw;

    case "NotEquals":
      if (refAnswer.numericValue !== null && refAnswer.numericValue !== undefined) {
        return refAnswer.numericValue !== targetNum;
      }
      if (refAnswer.selectedOptions?.length) {
        return !refAnswer.selectedOptions.includes(targetRaw);
      }
      return (refAnswer.answerText ?? "").trim() !== targetRaw;

    case "LessThanOrEqual":
      return (
        refAnswer.numericValue !== null &&
        refAnswer.numericValue !== undefined &&
        !Number.isNaN(targetNum) &&
        refAnswer.numericValue <= targetNum
      );

    case "GreaterThanOrEqual":
      return (
        refAnswer.numericValue !== null &&
        refAnswer.numericValue !== undefined &&
        !Number.isNaN(targetNum) &&
        refAnswer.numericValue >= targetNum
      );

    case "Contains": {
      const needle = targetRaw.toLocaleLowerCase("tr-TR");
      if (refAnswer.selectedOptions?.length) {
        return refAnswer.selectedOptions.some((opt) =>
          opt.toLocaleLowerCase("tr-TR").includes(needle),
        );
      }
      return (refAnswer.answerText ?? "")
        .toLocaleLowerCase("tr-TR")
        .includes(needle);
    }
  }
}

