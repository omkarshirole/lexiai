"use client";

import ContractReview from "@/components/protected/contract/ContractReview";

export default function ContractReviewPage() {
  return (
    <div className="page-container">
      <ContractReview />

      {/* Footer */}
      <footer className="border-t border-border mt-8">
        <div className="py-4">
          <div className="flex items-center justify-center space-x-6 text-xs text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              Terms of Service
            </a>
            <a href="#" className="hover:text-foreground transition-colors">
              Legal Notice
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
