import {
  AssignmentsScreen,
  AssignmentDetailScreen,
} from "@/features/learning/screens/AssignmentsScreen";
import { MaterialPlanPracticeScreen } from "@/features/student/screens/MaterialPlanPracticeScreen";
import { CourseDetailScreen } from "@/features/student/screens/CourseDetailScreen";
import { GradesScreen } from "@/features/student/screens/GradesScreen";
import {
  LearningPlansScreen,
  LearningPlanDetailScreen,
} from "@/features/student/screens/LearningPlansScreen";
import { ExamReviewScreen } from "@/features/student/screens/ExamReviewScreen";
import { StudyAnalysisScreen } from "@/features/student/screens/StudyAnalysisScreen";
import {
  PracticeScreen,
  PracticeResultScreen,
} from "@/features/student/screens/PracticeScreen";
import { ExamsScreen } from "@/features/learning/screens/ExamsScreen";
import { StudyCoachMaterialDetailScreen } from "@/features/study-coach/screens/StudyCoachMaterialDetailScreen";
import { StudyCoachKnowledgeMapScreen } from "@/features/study-coach/screens/StudyCoachKnowledgeMapScreen";
import { FlashcardsScreen } from "@/features/study-coach/screens/FlashcardsScreen";
import { StudyCoachQuizScreen } from "@/features/study-coach/screens/StudyCoachQuizScreen";
import { StudyCoachMasteryScreen } from "@/features/study-coach/screens/StudyCoachMasteryScreen";
import { StudyCoachInsightsScreen } from "@/features/study-coach/screens/StudyCoachInsightsScreen";
import type { StudentNavigate, StudentRoute } from "./student-routes";

interface Props {
  route: StudentRoute;
  onBack: () => void;
  onNavigate: StudentNavigate;
  onChat: (classId: string) => void;
  onExamModeChange: (active: boolean) => void;
}
export function StudentWorkspace({
  route,
  onBack,
  onNavigate,
  onChat,
  onExamModeChange,
}: Props) {
  switch (route.screen) {
    case "assignments":
      return (
        <AssignmentsScreen
          lessonId={route.lessonId}
          onBack={onBack}
          onNavigate={onNavigate}
        />
      );
    case "assignment":
      return (
        <AssignmentDetailScreen
          assignmentId={route.assignmentId}
          history={route.history}
          onBack={onBack}
        />
      );
    case "plan-practice":
      return (
        <MaterialPlanPracticeScreen
          planId={route.planId}
          onBack={onBack}
          onNavigate={onNavigate}
        />
      );
    case "course":
      return (
        <CourseDetailScreen
          {...route}
          onBack={onBack}
          onNavigate={onNavigate}
          onChat={onChat}
        />
      );
    case "exam":
      return (
        <ExamsScreen
          initialExamId={route.examId}
          onBack={onBack}
          onExamModeChange={onExamModeChange}
          onAnalysis={(attemptId) =>
            onNavigate({ screen: "analysis", attemptId })
          }
        />
      );
    case "attempt":
      return (
        <ExamsScreen
          initialAttemptId={route.attemptId}
          onBack={onBack}
          onExamModeChange={onExamModeChange}
          onAnalysis={(attemptId) =>
            onNavigate({ screen: "analysis", attemptId })
          }
        />
      );
    case "grades":
      return <GradesScreen onBack={onBack} />;
    case "plans":
      return <LearningPlansScreen onBack={onBack} onNavigate={onNavigate} />;
    case "plan":
      return (
        <LearningPlanDetailScreen
          {...route}
          onBack={onBack}
          onNavigate={onNavigate}
        />
      );
    case "review":
      return <ExamReviewScreen onBack={onBack} onNavigate={onNavigate} />;
    case "analysis":
      return (
        <StudyAnalysisScreen
          {...route}
          onBack={onBack}
          onNavigate={onNavigate}
        />
      );
    case "practice":
      return (
        <PracticeScreen {...route} onBack={onBack} onNavigate={onNavigate} />
      );
    case "practice-result":
      return <PracticeResultScreen {...route} onBack={onBack} />;
    case "study-material":
      return (
        <StudyCoachMaterialDetailScreen
          materialId={route.materialId}
          onBack={onBack}
          onMap={() =>
            onNavigate({
              screen: "knowledge-map",
              materialId: route.materialId,
            })
          }
          onFlashcards={() =>
            onNavigate({ screen: "flashcards", materialId: route.materialId })
          }
          onQuiz={() =>
            onNavigate({ screen: "study-quiz", materialId: route.materialId })
          }
          onMastery={() =>
            onNavigate({ screen: "mastery", materialId: route.materialId })
          }
          onInsights={() =>
            onNavigate({ screen: "insights", materialId: route.materialId })
          }
        />
      );
    case "knowledge-map":
      return route.materialId ? (
        <StudyCoachKnowledgeMapScreen
          materialId={route.materialId}
          onBack={onBack}
        />
      ) : (
        <StudyCoachMasteryScreen
          onBack={onBack}
          onQuiz={() => onNavigate({ screen: "study-quiz" })}
          onOpen={(screen, materialId) => onNavigate({ screen, materialId })}
        />
      );
    case "flashcards":
      return <FlashcardsScreen documentId={route.materialId} onBack={onBack} />;
    case "study-quiz":
      return (
        <StudyCoachQuizScreen documentId={route.materialId} onBack={onBack} />
      );
    case "mastery":
      return (
        <StudyCoachMasteryScreen
          documentId={route.materialId}
          onBack={onBack}
          onQuiz={() =>
            onNavigate({ screen: "study-quiz", materialId: route.materialId })
          }
          onOpen={(screen, materialId) => onNavigate({ screen, materialId })}
        />
      );
    case "insights":
      return (
        <StudyCoachInsightsScreen
          initialDocumentId={route.materialId}
          onNavigate={onNavigate}
          onBack={onBack}
          onFlashcards={() =>
            onNavigate({ screen: "flashcards", materialId: route.materialId })
          }
          onQuiz={() =>
            onNavigate({ screen: "study-quiz", materialId: route.materialId })
          }
          onMastery={() =>
            onNavigate({ screen: "mastery", materialId: route.materialId })
          }
        />
      );
    default:
      return null;
  }
}
