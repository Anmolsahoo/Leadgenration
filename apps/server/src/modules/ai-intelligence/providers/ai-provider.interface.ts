import type {
  AiAuditAnalysisResult,
  AiAuditBusinessInfo,
  AiStrategyResult,
  StartAiStrategyRequest,
  WebsiteResearchResult,
} from '@leadsphere/contracts';

export interface AiAuditPromptInput {
  businessInformation: AiAuditBusinessInfo;
  websiteResearch: WebsiteResearchResult;
}

export interface AiStrategyPromptInput {
  businessInformation: AiAuditBusinessInfo;
  websiteResearch: WebsiteResearchResult;
  auditResult: AiAuditAnalysisResult;
  preferences?: StartAiStrategyRequest | undefined;
}

export interface AiProvider {
  readonly name: string;
  generateBusinessAudit(input: AiAuditPromptInput): Promise<AiAuditAnalysisResult>;
  generateStrategy(input: AiStrategyPromptInput): Promise<AiStrategyResult>;
}
