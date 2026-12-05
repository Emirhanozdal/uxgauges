# Roadmap: turning qualitative qualities into credible numbers (internal, December 2026)

Summary of a literature pass. Items marked [unverified] must be checked against the primary source before any public use.

## Principles

- Stability across runs is not validity. Report both, separately.
- No LLM-assigned severity: derive severity from measured impact (share affected, on the primary path, above the fold)
  and check it against expert severity in the study.
- Appeal and complexity predictors (AIM, Webthetics, UIClip) predict ratings of appeal, not task success: keep them
  descriptive or percentile-based.
- Read every tool figure against the human ceiling (heuristic evaluation: any-two agreement 5-65%; UICrit expert
  Fleiss kappa 0.29-0.31 on critique validity).

## Proposals, ranked by credibility per effort

1. **Statistics layer for the study** (S-M): alpha per heuristic, Spearman-Brown curves rho_k = k rho / (1 + (k-1) rho),
   disattenuated r* = r / sqrt(r_xx r_yy), bootstrap CIs on per-rule precision/recall, prediction-powered inference
   (Angelopoulos et al., Science 2023, arXiv 2301.09633) for corpus-level violation rates from a large crawl plus the
   150 expert pages.
2. **Judge-bias battery** (S-M, `--judge-audit`): 3 paraphrases x 5 runs, a second model family, padded-evidence
   variant, with/without measured values. Report Fleiss kappa, paraphrase agreement, cross-family kappa, flip rate.
   Wang et al. ACL 2024 (2305.17926); Panickssery et al. NeurIPS 2024 (2404.13076); Zheng et al. NeurIPS 2023
   (2306.05685); Platt et al. 2025 (2512.04262, run-to-run kappa about 0.50).
3. **Anchored few-shot judged questions, calibrated to P(expert flags)** (M): retrieval of labelled examples; isotonic
   calibration with ECE. UICrit (Duan et al. UIST 2024, 2407.08850): critique validity 0.31 to 0.48 with few-shot.
4. **Pairwise mode with Bradley-Terry** (M, `--compare a b`): both orders, a pair counts only if both agree; reference
   pages with expert scores turn relative judgements into a position. UI-Bench 2508.20410; DesignPref 2511.20513.
5. **Primary-action salience** (M-L): UMSI (Fosco et al. UIST 2020, 2008.02912; AIM m9) saliency mass per interactive
   element; rank and ratio of the primary action. Validate on hand-marked UEyes webpages (Jiang et al. CHI 2023,
   CC BY 4.0). Descriptive until that check passes.
6. **Readability of running text** (S, descriptive): Ateşman 1997 (198.825 - 40.175 A - 2.610 B), Bezirci-Yılmaz 2010
   (YOD = sqrt(OKS x (0.84 H3 + 1.5 H4 + 3.5 H5 + 26.25 H6))), Çetinkaya-Uzun 2010 for Turkish; Flesch / Flesch-Kincaid
   for English. Only on 100+ words of paragraph text; Turkish syllables = vowels.
7. **Information scent of navigation labels** (M, high risk): fixed, versioned goals per page type; multilingual
   embeddings; weak scent (max cosine < tau) and competing links (top-1 minus top-2 < delta), thresholds from expert
   labels. Blackmon, Kitajima & Polson CHI 2005 (doi 10.1145/1054972.1054978); Bloodhound CHI 2003.
8. **False and hidden affordances** (M): looks-clickable vs is-clickable from the DOM; collect element labels during the
   study. Mobile prior: Swearngin & Li CHI 2019 (precision 90.2%, recall 87.0%).
9. **KLM/Fitts cost of form tasks** (M, descriptive and diff only): Katsanos et al. INTERACT 2013, 89.1% agreement with
   user data on web forms.
10. **Label proximity and Gestalt grouping** (S-M): own-label distance / nearest-other-label distance >= 1 is a finding;
    perceptual vs semantic groups. Xie et al. ESEC/FSE 2022 (2206.10352).
11. **DOM visual complexity and a replication of the pixel metrics** (S-M): Michailidou et al. IJHCS 2021 VCS
    [coefficients unverified]; correlate with Reinecke and Gajos ratings and UEyes; publish the replication table.
12. **Convention locations** (S): measured `h4.conventions` from Roth et al. 2010 expected regions [unverified]; agent
    findability only as an unscored note (agents over-succeed: Zhong et al. 2512.03568).

## What the portfolio should contain

Preregistered validation report with ceilings; dataset with a datasheet (URLs, dates, derived values, per-heuristic
labels, CC BY 4.0, no third-party screenshots); a small judge benchmark with the human ceiling on every chart; the AIM
replication; an arXiv write-up (then CHI LBW / UIST); rule cards with per-version validation figures.
Avoid: a single 0-100 score without intervals, LLM severity, calling saliency "clarity", "validated" before the study.

## To verify before public use

CWW and Bloodhound figures; Miniukovich 49%/32%; Webthetics r = 0.85; UMSI-on-UEyes AUC; licences of Imp1k, C3, Leiva
saliency data, tappability labels; Roth et al. 2010 regions; KLM operator values; current CHI LBW format.
