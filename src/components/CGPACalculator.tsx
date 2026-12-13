import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Calculator, GraduationCap, Users, User, Target, Award, Sparkles, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Subject {
  id: string;
  name: string;
  totalMarks: string;
  obtainedMarks: string;
  credits: string;
}

interface Course {
  id: string;
  name: string;
  code: string;
  credits: number;
}

interface CGPACalculatorProps {
  userId?: string;
}

const CGPACalculator = ({ userId }: CGPACalculatorProps) => {
  const [mode, setMode] = useState<"my-cgpa" | "others-cgpa">("my-cgpa");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  
  // My CGPA mode - subjects from courses
  const [mySubjects, setMySubjects] = useState<Subject[]>([]);
  
  // Others CGPA mode - manual entry
  const [otherSubjects, setOtherSubjects] = useState<Subject[]>([
    { id: "1", name: "Mathematics", totalMarks: "100", obtainedMarks: "85", credits: "4" },
    { id: "2", name: "Computer Science", totalMarks: "100", obtainedMarks: "90", credits: "4" }
  ]);
  
  const [calculatedCGPA, setCalculatedCGPA] = useState<number | null>(null);
  const [totalPercentage, setTotalPercentage] = useState<number | null>(null);

  // Target CGPA simulator states
  const [targetCGPA, setTargetCGPA] = useState("8.5");
  const [completedCredits, setCompletedCredits] = useState("60");
  const [currentCGPA, setCurrentCGPA] = useState("8.0");
  const [remainingCredits, setRemainingCredits] = useState("30");
  const [requiredFutureCGPA, setRequiredFutureCGPA] = useState<number | null>(null);

  // Fetch courses when in "my-cgpa" mode
  useEffect(() => {
    if (mode === "my-cgpa" && userId) {
      fetchCourses();
    }
  }, [mode, userId]);

  const fetchCourses = async () => {
    if (!userId) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("id, name, code, credits")
        .eq("user_id", userId);

      if (error) {
        toast.error("Failed to fetch courses");
        return;
      }

      setCourses(data || []);
      
      if (data && data.length > 0) {
        const subjectsFromCourses: Subject[] = data.map(course => ({
          id: course.id,
          name: `${course.code} - ${course.name}`,
          totalMarks: "100",
          obtainedMarks: "",
          credits: course.credits.toString()
        }));
        setMySubjects(subjectsFromCourses);
      } else {
        setMySubjects([]);
      }
    } catch (error) {
      toast.error("Error fetching courses");
    } finally {
      setLoading(false);
    }
  };

  const addSubject = () => {
    const newSubject: Subject = {
      id: Date.now().toString(),
      name: "",
      totalMarks: "100",
      obtainedMarks: "",
      credits: "3"
    };
    setOtherSubjects([...otherSubjects, newSubject]);
  };

  const removeSubject = (id: string) => {
    if (otherSubjects.length === 1) {
      toast.error("At least one subject is required");
      return;
    }
    setOtherSubjects(otherSubjects.filter(s => s.id !== id));
  };

  const updateMySubject = (id: string, field: "obtainedMarks" | "totalMarks", value: string) => {
    setMySubjects(mySubjects.map(s => 
      s.id === id ? { ...s, [field]: value } : s
    ));
  };

  const updateOtherSubject = (id: string, field: keyof Subject, value: string) => {
    setOtherSubjects(otherSubjects.map(s => 
      s.id === id ? { ...s, [field]: value } : s
    ));
  };

  const getGradePoint = (percentage: number): number => {
    if (percentage >= 90) return 10;
    if (percentage >= 80) return 9;
    if (percentage >= 70) return 8;
    if (percentage >= 60) return 7;
    if (percentage >= 50) return 6;
    if (percentage >= 40) return 5;
    return 0;
  };

  const getGrade = (percentage: number): string => {
    if (percentage >= 90) return "O (Outstanding)";
    if (percentage >= 80) return "A+ (Excellent)";
    if (percentage >= 70) return "A (Very Good)";
    if (percentage >= 60) return "B+ (Good)";
    if (percentage >= 50) return "B (Above Average)";
    if (percentage >= 40) return "C (Average)";
    return "F (Fail)";
  };

  const calculateCGPA = () => {
    const subjects = mode === "my-cgpa" ? mySubjects : otherSubjects;
    
    if (subjects.length === 0) {
      toast.error("No subjects to calculate");
      return;
    }

    let totalCredits = 0;
    let totalGradePoints = 0;
    let totalObtained = 0;
    let totalMaxMarks = 0;

    for (const subject of subjects) {
      const obtained = parseFloat(subject.obtainedMarks);
      const total = parseFloat(subject.totalMarks);
      const credits = parseFloat(subject.credits);

      if (isNaN(obtained) || isNaN(total) || isNaN(credits)) {
        toast.error("Please fill all obtained marks with valid numbers");
        return;
      }

      if (obtained > total) {
        toast.error("Obtained marks cannot exceed total marks");
        return;
      }

      if (obtained < 0 || total <= 0 || credits <= 0) {
        toast.error("Please enter valid positive numbers");
        return;
      }

      const percentage = (obtained / total) * 100;
      const gradePoint = getGradePoint(percentage);

      totalCredits += credits;
      totalGradePoints += gradePoint * credits;
      totalObtained += obtained;
      totalMaxMarks += total;
    }

    const cgpa = totalGradePoints / totalCredits;
    const overallPercentage = (totalObtained / totalMaxMarks) * 100;

    setCalculatedCGPA(parseFloat(cgpa.toFixed(2)));
    setTotalPercentage(parseFloat(overallPercentage.toFixed(2)));
    toast.success("CGPA calculated successfully!");
  };

  const simulateTargetCGPA = () => {
    const target = parseFloat(targetCGPA);
    const curr = parseFloat(currentCGPA);
    const compCreds = parseFloat(completedCredits);
    const remCreds = parseFloat(remainingCredits);

    if (isNaN(target) || isNaN(curr) || isNaN(compCreds) || isNaN(remCreds) || remCreds <= 0) {
      toast.error("Please enter valid numbers for target simulation");
      return;
    }

    // Required = (Target * Total - Current * Completed) / Remaining
    const totalCreds = compCreds + remCreds;
    const reqFutureGradePoints = (target * totalCreds - curr * compCreds) / remCreds;

    setRequiredFutureCGPA(parseFloat(reqFutureGradePoints.toFixed(2)));
    toast.success("Target scenario simulated!");
  };

  const resetCalculator = () => {
    if (mode === "my-cgpa") {
      setMySubjects(mySubjects.map(s => ({ ...s, obtainedMarks: "" })));
    } else {
      setOtherSubjects([{ id: "1", name: "", totalMarks: "100", obtainedMarks: "", credits: "3" }]);
    }
    setCalculatedCGPA(null);
    setTotalPercentage(null);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm rounded-2xl">
        <CardHeader className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <CardTitle className="text-lg sm:text-xl font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6 text-indigo-600 dark:text-indigo-400 shrink-0" />
                CGPA & Performance Calculator
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Calculate your predicted GPA/CGPA and simulate future grade goals
              </CardDescription>
            </div>

            <div className="grid grid-cols-2 sm:flex w-full sm:w-auto items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <Button
                variant={mode === "my-cgpa" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setMode("my-cgpa")}
                className="rounded-lg text-xs font-semibold"
              >
                <User className="h-3.5 w-3.5 mr-1 text-indigo-500" /> My Courses
              </Button>
              <Button
                variant={mode === "others-cgpa" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setMode("others-cgpa")}
                className="rounded-lg text-xs font-semibold"
              >
                <Users className="h-3.5 w-3.5 mr-1 text-indigo-500" /> Custom Entry
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-5 sm:space-y-6">
          {mode === "my-cgpa" ? (
            mySubjects.length === 0 ? (
              <div className="text-center py-8 p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <p className="text-slate-600 dark:text-slate-300 font-medium mb-1">No enrolled courses found.</p>
                <p className="text-xs text-slate-400">Add courses under the &quot;Courses&quot; tab or switch to &quot;Custom Entry&quot; mode.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3">
                  {mySubjects.map((subject) => (
                    <div key={subject.id} className="grid grid-cols-12 gap-2.5 sm:gap-3 items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="col-span-12 sm:col-span-5">
                        <Label className="text-xs font-medium text-slate-500">Course</Label>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{subject.name}</p>
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Label className="text-xs font-medium text-slate-500">Credits</Label>
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{subject.credits}</p>
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <Label className="text-xs font-medium text-slate-500">Total</Label>
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{subject.totalMarks}</p>
                      </div>
                      <div className="col-span-4 sm:col-span-3">
                        <Label className="text-xs font-medium text-slate-500">Obtained</Label>
                        <Input
                          type="number"
                          placeholder="85"
                          value={subject.obtainedMarks}
                          onChange={(e) => updateMySubject(subject.id, "obtainedMarks", e.target.value)}
                          className="h-9 sm:h-8 rounded-lg text-base sm:text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                {otherSubjects.map((subject) => (
                  <div key={subject.id} className="grid grid-cols-12 gap-2 items-end p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div className="col-span-10 sm:col-span-4">
                      <Label className="text-xs text-slate-500">Subject Name</Label>
                      <Input
                        placeholder="Subject Name"
                        value={subject.name}
                        onChange={(e) => updateOtherSubject(subject.id, "name", e.target.value)}
                        className="h-9 sm:h-8 rounded-lg text-base sm:text-xs mt-1"
                      />
                    </div>
                    <div className="col-span-2 sm:hidden flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Remove subject"
                        onClick={() => removeSubject(subject.id)}
                        className="h-9 w-9 p-0 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <Label className="text-xs text-slate-500">Credits</Label>
                      <Input
                        type="number"
                        value={subject.credits}
                        onChange={(e) => updateOtherSubject(subject.id, "credits", e.target.value)}
                        className="h-9 sm:h-8 rounded-lg text-base sm:text-xs mt-1"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <Label className="text-xs text-slate-500">Max Marks</Label>
                      <Input
                        type="number"
                        value={subject.totalMarks}
                        onChange={(e) => updateOtherSubject(subject.id, "totalMarks", e.target.value)}
                        className="h-9 sm:h-8 rounded-lg text-base sm:text-xs mt-1"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-3">
                      <Label className="text-xs text-slate-500">Obtained</Label>
                      <Input
                        type="number"
                        placeholder="Marks"
                        value={subject.obtainedMarks}
                        onChange={(e) => updateOtherSubject(subject.id, "obtainedMarks", e.target.value)}
                        className="h-9 sm:h-8 rounded-lg text-base sm:text-xs mt-1"
                      />
                    </div>
                    <div className="hidden sm:flex sm:col-span-1 justify-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label="Remove subject"
                        onClick={() => removeSubject(subject.id)}
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={addSubject}
                className="w-full border-dashed rounded-xl h-9"
              >
                <Plus className="h-4 w-4 mr-2" /> Add Subject
              </Button>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2.5 sm:gap-3 pt-2">
            <Button
              onClick={calculateCGPA}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm h-10"
            >
              <Calculator className="h-4 w-4 mr-2" /> Calculate CGPA
            </Button>
            <Button variant="outline" onClick={resetCalculator} className="rounded-xl h-10">
              <RefreshCw className="h-4 w-4 mr-1" /> Reset
            </Button>
          </div>

          {/* Calculation Result Display */}
          {calculatedCGPA !== null && (
            <div className="p-5 sm:p-6 bg-indigo-600 rounded-2xl text-white shadow-lg space-y-3 animate-fade-in">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-100">Predicted Result</span>
                  <h3 className="text-3xl sm:text-4xl font-extrabold mt-1">{calculatedCGPA} <span className="text-base sm:text-lg font-medium text-indigo-100">/ 10.0</span></h3>
                </div>
                <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
                  <Award className="h-7 w-7 sm:h-8 sm:w-8 text-yellow-300" />
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-indigo-100">
                  <span>Overall Percentage</span>
                  <span>{totalPercentage}%</span>
                </div>
                <Progress value={totalPercentage || 0} className="h-2 bg-white/20" />
              </div>
              <p className="text-xs text-indigo-100 font-medium">Grade Standing: {getGrade(totalPercentage || 0)}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Target CGPA Simulator */}
      <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shadow-sm rounded-2xl">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Target className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Target CGPA Simulator
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Find out what average GPA you need in remaining semesters to hit your graduation goal
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Current CGPA</Label>
              <Input
                type="number"
                step="0.01"
                value={currentCGPA}
                onChange={(e) => setCurrentCGPA(e.target.value)}
                className="rounded-xl h-10 sm:h-9 text-base sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Completed Credits</Label>
              <Input
                type="number"
                value={completedCredits}
                onChange={(e) => setCompletedCredits(e.target.value)}
                className="rounded-xl h-10 sm:h-9 text-base sm:text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Target CGPA Goal</Label>
              <Input
                type="number"
                step="0.01"
                value={targetCGPA}
                onChange={(e) => setTargetCGPA(e.target.value)}
                className="rounded-xl h-10 sm:h-9 text-base sm:text-xs font-semibold text-indigo-600"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Remaining Credits</Label>
              <Input
                type="number"
                value={remainingCredits}
                onChange={(e) => setRemainingCredits(e.target.value)}
                className="rounded-xl h-10 sm:h-9 text-base sm:text-xs"
              />
            </div>
          </div>

          <Button onClick={simulateTargetCGPA} className="w-full h-10 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 rounded-xl">
            <Sparkles className="h-4 w-4 mr-2" /> Calculate Required GPA
          </Button>

          {requiredFutureCGPA !== null && (
            <div className={`p-4 rounded-xl text-sm font-medium border ${
              requiredFutureCGPA > 10 
                ? 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 border-red-200' 
                : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200'
            }`}>
              {requiredFutureCGPA > 10 ? (
                <span>Goal requires a GPA of <strong>{requiredFutureCGPA}</strong> in future credits, which exceeds the max 10.0 scale. Consider adjusting your target.</span>
              ) : (
                <span>To achieve a target CGPA of <strong>{targetCGPA}</strong>, you need an average GPA of <strong>{requiredFutureCGPA}</strong> in your remaining {remainingCredits} credits.</span>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CGPACalculator;
