class ContractPatterns:
    """Comprehensive contract risk patterns with fixed regex"""
    
    def __init__(self):
        self.patterns = self._initialize_patterns()
        self.risk_keywords = self._initialize_risk_keywords()
        self.contextual_patterns = self._initialize_contextual_patterns()
    
    def _initialize_patterns(self):
        return [
            {
                "category": "Termination Risk",
                "clause_type": "TERMINATION", 
                "risk_level": "HIGH",
                "patterns": [
                    r"terminate.*without.*notice",
                    r"terminate.*at.*will",
                    r"terminate.*sole.*discretion",
                    r"immediate.*termination",
                    r"terminate.*without.*cause",
                    r"end.*agreement.*immediately"
                ],
                "description": "Contract allows termination with minimal notice or justification",
                "concerns": [
                    "Sudden contract termination risk",
                    "Lack of adequate notice period", 
                    "No protection against arbitrary termination"
                ],
                "strategies": [
                    "Negotiate minimum notice period",
                    "Add termination for cause requirements",
                    "Include cure period provisions"
                ],
                "priority": 8,
                "confidence": 0.9
            },
            {
                "category": "Liability Risk",
                "clause_type": "LIABILITY",
                "risk_level": "CRITICAL",
                "patterns": [
                    r"unlimited.*liability",
                    r"liable.*for.*all.*damages",
                    r"responsible.*for.*any.*loss",
                    r"indemnify.*against.*all.*claims",
                    r"hold.*harmless.*from.*any",
                    r"total.*liability.*exceeds"
                ],
                "description": "Excessive liability exposure with unlimited financial risk",
                "concerns": [
                    "Unlimited financial exposure",
                    "Disproportionate risk allocation", 
                    "Potential bankruptcy risk"
                ],
                "strategies": [
                    "Cap liability at contract value",
                    "Exclude consequential damages",
                    "Negotiate mutual indemnification"
                ],
                "priority": 10,
                "confidence": 0.95
            },
            {
                "category": "Payment Risk",
                "clause_type": "PAYMENT",
                "risk_level": "HIGH", 
                "patterns": [
                    r"payment.*due.*immediately",
                    r"no.*refund",
                    r"non-refundable",
                    r"penalty.*for.*late.*payment",
                    r"interest.*rate.*of.*\d+%",
                    r"late.*fee.*of.*\$\d+"
                ],
                "description": "Harsh payment terms with penalties and no refund provisions",
                "concerns": [
                    "Immediate payment requirements",
                    "High penalty fees",
                    "No refund protection"
                ],
                "strategies": [
                    "Negotiate payment schedule",
                    "Reduce penalty rates", 
                    "Add refund provisions for cause"
                ],
                "priority": 7,
                "confidence": 0.85
            },
            {
                "category": "Intellectual Property Risk",
                "clause_type": "INTELLECTUAL_PROPERTY",
                "risk_level": "HIGH",
                "patterns": [
                    r"all.*rights.*belong.*to",
                    r"work.*for.*hire",
                    r"assign.*all.*intellectual.*property",
                    r"waive.*moral.*rights",
                    r"transfer.*all.*rights",
                    r"exclusive.*license.*to"
                ],
                "description": "Broad IP assignment with potential overreach",
                "concerns": [
                    "Loss of IP ownership",
                    "Overly broad assignment",
                    "No retained rights"
                ],
                "strategies": [
                    "Limit assignment to project-specific IP",
                    "Retain pre-existing IP rights",
                    "Negotiate shared ownership"
                ],
                "priority": 8,
                "confidence": 0.9
            },
            {
                "category": "Confidentiality Risk", 
                "clause_type": "CONFIDENTIALITY",
                "risk_level": "MEDIUM",
                "patterns": [
                    r"perpetual.*confidentiality",
                    r"confidential.*information.*includes.*all",
                    r"non-disclosure.*indefinitely",
                    r"confidentiality.*period.*of.*\d+.*years"
                ],
                "description": "Overly broad or perpetual confidentiality requirements",
                "concerns": [
                    "Indefinite confidentiality period",
                    "Overly broad definition",
                    "Unfair information restrictions"
                ],
                "strategies": [
                    "Limit confidentiality period",
                    "Define confidential information clearly",
                    "Add standard exceptions"
                ],
                "priority": 5,
                "confidence": 0.8
            },
            {
                "category": "Governing Law Risk",
                "clause_type": "GOVERNING_LAW",
                "risk_level": "MEDIUM",
                "patterns": [
                    r"governed.*by.*laws.*of.*(?:delaware|new york|california|texas)",
                    r"jurisdiction.*of.*courts.*in.*(?:delaware|new york|california)",
                    r"arbitration.*in.*(?:delaware|new york|singapore|london)",
                    r"exclusive.*jurisdiction.*of"
                ],
                "description": "Potentially unfavorable jurisdiction or governing law provisions",
                "concerns": [
                    "Inconvenient legal jurisdiction",
                    "Unfamiliar legal system",
                    "Higher dispute resolution costs"
                ],
                "strategies": [
                    "Negotiate mutual jurisdiction",
                    "Choose neutral arbitration location",
                    "Select familiar governing law"
                ],
                "priority": 4,
                "confidence": 0.75
            },
            {
                "category": "Indemnification Risk",
                "clause_type": "INDEMNIFICATION",
                "risk_level": "CRITICAL",
                "patterns": [
                    r"indemnify.*against.*any.*and.*all.*claims",
                    r"indemnification.*obligation.*shall.*survive",
                    r"hold.*harmless.*from.*any.*and.*all.*liability",
                    r"indemnify.*for.*third-party.*claims",
                    r"unilateral.*indemnity"
                ],
                "description": "Broad or non-reciprocal indemnification clauses exposing the client to third-party claims and significant legal defense costs",
                "concerns": [
                    "Disproportionate indemnity exposure",
                    "Requirement to defend third-party lawsuits",
                    "Uncapped indemnification liability"
                ],
                "strategies": [
                    "Make indemnification mutual",
                    "Cap indemnification liability at contract value",
                    "Exclude claims arising from client's simple negligence"
                ],
                "priority": 9,
                "confidence": 0.95
            },
            {
                "category": "Warranty Disclaimer Risk",
                "clause_type": "GENERAL",
                "risk_level": "HIGH",
                "patterns": [
                    r"as.*is",
                    r"with.*all.*faults",
                    r"disclaims.*all.*warranties",
                    r"no.*warranty.*of.*any.*kind",
                    r"merchantability.*and.*fitness.*for.*a.*particular.*purpose"
                ],
                "description": "Broad disclaimers of all warranties, selling services or goods 'As-Is' and stripping client of basic commercial protections",
                "concerns": [
                    "No recourse for defective services/goods",
                    "Complete transfer of quality risks to the client",
                    "Excludes standard implied warranties of merchantability"
                ],
                "strategies": [
                    "Negotiate minimum quality and fit-for-purpose warranties",
                    "Require standard SLAs (Service Level Agreements)",
                    "Reject absolute 'As-Is' wording"
                ],
                "priority": 7,
                "confidence": 0.9
            },
            {
                "category": "Restrictive Covenant Risk",
                "clause_type": "GENERAL",
                "risk_level": "HIGH",
                "patterns": [
                    r"non-compete",
                    r"non-solicit",
                    r"shall.*not.*compete",
                    r"not.*solicit.*employees",
                    r"restrictive.*covenant"
                ],
                "description": "Restrictive covenants limiting the client's ability to conduct business, hire employees, or work in specific fields",
                "concerns": [
                    "Business growth or hiring constraints",
                    "Unfair limitations on professional mobility",
                    "High risk of breach and injunctions"
                ],
                "strategies": [
                    "Narrow geographical and time scope",
                    "Limit non-solicitation only to key personnel",
                    "Change non-compete covenants into simple confidentiality protections"
                ],
                "priority": 8,
                "confidence": 0.92
            },
            {
                "category": "Force Majeure Risk",
                "clause_type": "FORCE_MAJEURE",
                "risk_level": "MEDIUM",
                "patterns": [
                    r"force.*majeure",
                    r"act.*of.*god",
                    r"excuse.*performance.*due.*to",
                    r"unforeseen.*circumstances.*beyond.*control"
                ],
                "description": "Unbalanced Force Majeure clause excusing one party indefinitely without termination rights for the other party",
                "concerns": [
                    "Indefinite suspension of obligations",
                    "No right to terminate if service is interrupted long-term",
                    "Unilateral excusing of performance"
                ],
                "strategies": [
                    "Add termination rights if Force Majeure exceeds 30 days",
                    "Ensure payment obligations are not excused",
                    "Make Force Majeure provisions mutual"
                ],
                "priority": 5,
                "confidence": 0.8
            }
        ]
    
    def _initialize_risk_keywords(self):
        """Keywords that indicate high-risk content"""
        return {
            "critical": ["unlimited", "liable", "indemnify", "penalty", "terminate", "forfeit"],
            "high": ["exclusively", "perpetual", "irrevocable", "waive", "assign", "transfer"],
            "medium": ["confidential", "proprietary", "jurisdiction", "governing", "arbitration"]
        }
    
    def _initialize_contextual_patterns(self):
        """Patterns that need contextual analysis"""
        return {
            "financial_thresholds": [
                r"\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?",  # Money amounts
                r"\d+(?:\.\d+)?%",  # Percentages
                r"\d+\s*(?:times|x)\s*(?:the|contract|annual)"  # Multipliers
            ],
            "time_constraints": [
                r"\d+\s*(?:days?|hours?|business\s*days?)",
                r"immediately",
                r"without\s*delay",
                r"forthwith"
            ],
            "absolute_language": [
                r"\b(?:all|any|every|entire|complete|total|unlimited|absolute)\b",
                r"\b(?:never|always|forever|perpetual|permanent)\b"
            ]
        }
    
    def get_all_patterns(self):
        """Return all contract risk patterns"""
        return self.patterns
    
    def get_risk_keywords(self):
        """Return risk keywords for NLP filtering"""
        return self.risk_keywords
    
    def get_patterns_by_category(self, category: str):
        """Get patterns for specific category"""
        return [p for p in self.patterns if p["category"] == category]
    
    def get_patterns_by_risk_level(self, risk_level: str):
        """Get patterns by risk level"""
        return [p for p in self.patterns if p["risk_level"] == risk_level]
