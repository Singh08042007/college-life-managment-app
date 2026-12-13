import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const NotFound = () => {
  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-slate-50 dark:bg-[#0b0f19] px-4 py-12 text-slate-900 dark:text-slate-100">
      <div className="max-w-md w-full text-center space-y-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="h-14 w-14 rounded-2xl bg-white ring-1 ring-slate-200/80 shadow-sm p-1 mx-auto overflow-hidden">
          <img
            src="/campus-nexus-logo.png"
            alt="Campus Nexus"
            className="h-full w-full rounded-xl object-cover"
          />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-400">404</h1>
          <p className="text-lg font-bold text-slate-900 dark:text-slate-100">Page not found</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            The page you requested does not exist or has moved.
          </p>
        </div>
        <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Return to Campus Nexus
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
