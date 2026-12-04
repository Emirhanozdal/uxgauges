# Prior art and gap analysis: measured, evidence-backed UX/heuristic evaluation

Research date: 2026-12-04. Scope: academic work, open-source tools, agent skills / MCP servers, commercial products, gaps, and recommendations for an MIT-licensed tool that turns Nielsen's 10 heuristics (and other qualitative UX principles) into measured, evidence-backed scores on a live web page, using an LLM only for judgments that cannot be measured, and reporting run-to-run agreement.

Conventions:
- Every item carries a link and a date (publication date, or for repos the last push date as reported by the GitHub API on 2026-12-04).
- **[unverified]** marks claims I could not confirm from a primary source in this session.
- **[from memory]** marks standard references I cite from background knowledge without re-fetching them in this session; check before quoting a number in public material.
- Vendor accuracy figures are self-reported unless stated otherwise.

---

## 0. Executive summary

1. **The idea of "measure what you can, ask an LLM only for the rest" is not new in principle, but nobody ships it for Nielsen heuristics on live pages with per-heuristic coverage and agreement reporting.** The closest designs are:
   - **Baymard UX-Ray** (commercial, e-commerce only): AI classifies UI patterns; deterministic rules written by researchers judge them; each guideline is shipped only after it reaches >= 95% agreement with human auditors on many sites. This is the strongest precedent for our architecture and validation bar. It is closed, paid, e-commerce-specific, and not organised by Nielsen heuristics.
   - **AIM (Aalto Interface Metrics)**, MIT-licensed: 25 published, cited visual metrics on screenshots (clutter, colourfulness, grid quality, white space, saliency). It measures pixels, not DOM or interaction, and does not map to heuristics. Repo largely inactive since mid-2023.
   - **squint-mcp** (2026): a small MCP server that crosses DOM/CSS with rendered pixels to find visual defects with evidence. Defect detection, not heuristic scoring.
2. **The open-source/agent space in 2025–2026 is crowded with LLM-only "Nielsen audit" skills and MCP servers** (dozens on GitHub, skills.sh, npm). Almost all of them are prompts and checklists. Scores are LLM-assigned or deduction formulas over LLM findings. None that I found reports calibration against expert ratings or run-to-run agreement.
3. **Academic evidence says LLM-only heuristic evaluation is unreliable as a scorer:** GPT-4o found 21.2% of the issues experts found (Guerino et al., INTERACT 2025). Baymard measured about 20% accuracy for GPT-4 (2023). Microsoft researchers measured 50–75% accuracy for four commercial AI tools (2025, as reported by Baymard/NN/g). Run-to-run issue-presence agreement for GPT-4o was kappa ~0.50 with severity exact agreement ~56% (Platt et al., VL/HCC 2025). Human evaluators also disagree a lot (any-two agreement 5–65%, Hertzum & Jacobsen 2001). So reporting agreement is necessary, not optional.
4. **Calibration data exists but is thin and mostly mobile/screenshot-based:** UICrit (CC BY 4.0, 1,000 Rico mobile screens, 3 raters each, aesthetics/usability/learnability/efficiency ratings + boxed critiques), Reinecke & Gajos visual-appeal ratings (430 websites, ~40k raters), UEyes eye-tracking (CC BY 4.0), MLLM-as-UI-judge benchmark (2025), DesignPref (2025). No public dataset gives per-heuristic expert severity labels for live web pages. Building and releasing one would be a real contribution.
5. **What would clearly set us apart** (section 5): a versioned open rule catalogue in which every rule cites its source and threshold; explicit per-heuristic coverage (what share of the heuristic is measured, what share is LLM-judged, what is out of scope); a published validation study against multiple expert raters with Krippendorff's alpha; reproducibility reports (same page, N runs); safe live-interaction probes (error recovery, undo, feedback latency) that screenshot tools cannot do. Avoid "first", "best" and accuracy claims we have not measured ourselves.

---

## 1. Academic work

### 1.1 Surveys of automated usability evaluation

| Work | Date | What it gives us |
|---|---|---|
| Ivory & Hearst, *The state of the art in automating usability evaluation of user interfaces*, ACM Computing Surveys 33(4):470–516. [PDF](https://webtango.berkeley.edu/papers/ue-survey/p470-ivory.pdf), [dblp](https://dblp.org/rec/journals/csur/IvoryH01) | 2001 (tech report 2000) | Taxonomy of automation levels: capture, analysis, critique. Separates WIMP from web UIs. Still the reference taxonomy. Our tool sits at "analysis + critique" for inspection methods. |
| Ivory, Sinha & Hearst, *Empirically validated web page design metrics*, CHI 2001. [page](https://webtango.berkeley.edu/papers/chi2001/index.html) | 2001 | 150+ page-level measures (text amount, link count, colour use, etc.) trained against expert ratings (Webby Awards). The paper itself says concrete thresholds for many measures were still open. |
| Ivory & Hearst, CHI 2002 (WebTango). [PDF](https://bailando.berkeley.edu/papers/chi2002.pdf); Ivory dissertation [PDF](https://webtango.berkeley.edu/papers/thesis/thesis.pdf) | 2002 | 157 measures, statistical models separating good/average/poor pages with ~94% reported accuracy. Closest historical precedent for "quantitative web page quality from DOM measures". Learned profiles, not per-heuristic, and the web has changed since. |
| Kuric, Demcak, Krajcovic, Lang, *Systematic Literature Review of Automation and AI in Usability Issue Detection*, arXiv:2504.01415. [arXiv](https://arxiv.org/abs/2504.01415) | 2025-04-02 | 155 publications reviewed; the modern successor to Ivory & Hearst. Use it as the bibliography seed for the related-work section. (I read only the abstract.) |

### 1.2 Computational aesthetics and visual complexity

| Work | Date | Metrics / findings | Use for us |
|---|---|---|---|
| Ngo, Teo & Byrne, *Modelling interface aesthetics*, Information Sciences 152:25–46. [record](https://shdl.mmu.edu.my/2562), [author page](https://www.mi.sanu.ac.rs/vismath/ngo/index.html) | 2003 | 14 layout measures over element bounding boxes: balance, equilibrium, symmetry, sequence, cohesion, unity, proportion, simplicity, density, regularity, economy, homogeneity, rhythm, order/complexity **[list from memory; confirm in full text]**. | Computable straight from DOM boxes, so cheap and deterministic. Validation against human ratings is weaker than later work; treat as descriptive signals, not scored thresholds. |
| Rosenholtz, Li & Nakano, *Measuring visual clutter*, Journal of Vision 7(2):17. doi:10.1167/7.2.17. [MIT](https://persci.mit.edu/?p=459), [MATLAB code](https://dspace.mit.edu/handle/1721.1/37593) | 2007 | Feature Congestion, Subband Entropy, Edge Density. Feature Congestion also captures colour variability. A 2014 J. Vision replication found edge density at least as good for search ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC4528410)). | Clutter signal for H8 (aesthetic and minimalist design). No absolute threshold: use percentiles against a reference corpus. |
| Reinecke et al., *Predicting users' first impressions of website aesthetics with a quantification of perceived visual complexity and colorfulness*, CHI 2013. [PDF](https://kgajos.seas.harvard.edu/papers/reinecke13aesthetics.pdf) | 2013 | 450 websites, 548 raters; colourfulness and complexity models explain nearly half the variance in appeal. | Proven predictors of first-impression appeal; good for an aesthetics sub-score, not for usability. |
| Reinecke & Gajos, *Quantifying visual preferences around the world*, CHI 2014. [page](https://eecs.harvard.edu/~kgajos/papers/2014/reinecke14visual.shtml), [PDF](https://kgajos.seas.harvard.edu/papers/reinecke14visual.pdf) | 2014 | 2.4M ratings from ~40k participants on 430 website screenshots, released as a public dataset (access instructions in the paper). | Calibration set for aesthetics signals (see 1.6). Licence terms **[unverified]**. |
| Miniukovich & De Angeli, *Quantification of interface visual complexity* (AVI 2014); *Computation of interface aesthetics* (CHI 2015, honourable mention, pp. 1163–1172); *Visual diversity and user interface quality* (British HCI 2015). [thesis PDF](https://iris.unitn.it/retrieve/4428babf-9533-4673-b270-55d7adbd29f9/aesthetics_thesis_v1.2.12_final_1.pdf), [CHI 2015 record](https://iris.unitn.it/handle/11572/116791) | 2014–2015 | 8 automatic metrics (visual clutter, colour variability, symmetry, grid quality, white space, figure-ground contrast, contour congestion, etc.). A reported figure is that six metrics explained ~40% of complexity and ~36% of aesthetics variance **[snippet-level; confirm in paper]**. | The metric set AIM implements. Grid quality and white space are DOM-computable. |
| Tuch et al., visual complexity and prototypicality in first impressions of websites, IJHCS 70(11) | 2012 **[from memory]** | Low complexity + high prototypicality rated most appealing in 50 ms exposures. | Supports a "prototypicality / convention" signal for H4 (consistency and standards). |
| Lindgaard et al., *Attention web designers: You have 50 milliseconds to make a good first impression!*, Behaviour & IT 25(2) | 2006 **[from memory]** | Visual appeal judged within 50 ms, consistent with longer exposures. | Background for why aesthetics affects perceived usability. |
| Baughan, August, Yamashita & Reinecke, *Keep it Simple: How visual complexity and preferences impact search efficiency on websites*, CHI 2020. [PDF](https://par.nsf.gov//servlets/purl/10156432) | 2020 | Higher visual complexity slows visual search on websites. | Links complexity metrics to an efficiency outcome (H7/H8), not only to taste. |

### 1.3 Aalto Interface Metrics (AIM) and Oulasvirta's group

- **AIM**: Oulasvirta et al., *Aalto Interface Metrics (AIM): A service and codebase for computational GUI evaluation*, UIST 2018 Adjunct. [paper](https://acris.aalto.fi/ws/portalfiles/portal/30261274/ELEC_oulasvirta_et_al_2018_002_.pdf), [service](https://interfacemetrics.aalto.fi), [repo aalto-ui/aim](https://github.com/aalto-ui/aim) — **MIT**, 66 stars, last push 2023-06-11.
  - Input: URL or screenshot. Python/Tornado backend, Vue frontend, MongoDB.
  - Metrics in `metrics.json` (checked 2026-12-04), each with references and an "evidence" level of 1–4:
    - Colour perception: PNG size (m1), distinct RGB (m3), WAVE colour preference (m10), static/dynamic clusters (m11/m12), luminance SD (m13), LAB/HSV stats (m14/m16), Hasler–Süsstrunk colourfulness (m15, evidence 4), distinct HSV (m17), RGB per cluster (m19), colour harmony (m20).
    - Perceptual fluency: JPEG size (m2), contour density (m4, evidence 4), figure-ground contrast (m5), contour congestion (m6), subband entropy (m7), feature congestion (m8), UMSI saliency (m9, evidence 4), grid quality (m21, evidence 4), white space (m22), segmentation (m24/m25), MD-EAM attention (m30).
    - Aesthetics: NIMA (m18). Accessibility: colour-blindness simulation (m23, evidence 4).
  - What it lacks: no DOM semantics, no interaction, no mapping to heuristics, no pass/fail thresholds (histograms against a reference set instead), no agreement reporting.
  - Relevance: the best open, cited source for pixel-level metrics. Being MIT-licensed, its metric definitions can be ported to the browser (canvas) with attribution.
- **Other Aalto/Oulasvirta work worth citing:** UEyes eye-tracking dataset (CHI 2023, see 1.6); VSGUI10K visual search data ([repo](https://github.com/aalto-ui/VSGUI10K), MIT, IJHCS 2025); computational interaction and layout optimisation more broadly ([group page](https://aalto.fi/en/department-of-communications-and-networking/user-interfaces)).

### 1.4 Operationalising Nielsen's heuristics into metrics

I found **no paper that gives a validated, measurable metric for each of the ten heuristics on live web pages.** What exists:

- **Rukshan & Baravalle (2011)**: a quantitative, Nielsen-inspired approach run automatically over the XHTML of DMOZ homepages, using checklist rules such as title length. [PDF](https://core.ac.uk/download/219372662.pdf). Static markup only.
- **Quantitative heuristic evaluation of e-commerce sites**, arXiv:1801.04829 (2018). [PDF](https://arxiv.org/pdf/1801.04829). Builds on USABAIPO-H: scores how well human heuristic-evaluation results comply. This quantifies human HE output; it does not measure the page.
- **Ivory/WebTango (2001–2002)**: measures map to guidelines, not to Nielsen's ten.
- **Platt, Luchs & Nizamani (2025)**: LLM over source code, per-heuristic presence/severity (see 1.6). LLM judgment, not measurement.
- **Baymard UX-Ray** is the industrial version of "operationalise guidelines into checks" (section 3), but for Baymard's e-commerce guidelines, not Nielsen's.

**Gap:** a public, cited mapping from heuristic → measurable signal → threshold → source, plus an explicit statement of what each heuristic's measurable part leaves out, does not exist. This is our clearest research contribution.

### 1.5 Reliability of human heuristic evaluation (the evaluator effect)

- **Hertzum & Jacobsen**, *The evaluator effect: A chilling fact about usability evaluation methods*, IJHCI 13(4) (2001). [record](https://forskning.ruc.dk/da/publications/the-evaluator-effect-a-chilling-fact-about-usability-evaluation-m/). Eleven studies of cognitive walkthrough, heuristic evaluation and think-aloud: **average any-two evaluator agreement 5%–65%**. No method is clearly better; use multiple evaluators.
- **Sauro, MeasuringU** meta-review: median any-two agreement 27% (range 4–75%) across 33 studies. [article](https://measuringu.com/evaluator-effect/). Different dataset from Hertzum & Jacobsen.
- **Hertzum & Jacobsen, problem detection and severity judgments** (evaluator effect also in severity). [record](https://researchprofiles.ku.dk/en/publications/the-evaluator-effect-in-usability-studies-problem-detection-and-s/)
- **Nielsen & Molich (1990), Nielsen (1992), Nielsen & Landauer (1993):** a single evaluator finds about 35% of problems; 3–5 evaluators are recommended **[from memory; NN/g "How to conduct a heuristic evaluation"]**.
- **Molich's CUE studies** (Comparative Usability Evaluation): professional teams' findings overlap little **[from memory]**.

Implication: any "accuracy vs. expert" figure we report must state how many experts, their agreement with each other (the ceiling), and the metric used. Agreement with a single expert is not meaningful.

### 1.6 LLM-based heuristic evaluation, UI critique, and simulated users (2024–2026)

| Work | Date | Method | Key result |
|---|---|---|---|
| Duan, Warner, Li, Hartmann, *Generating automatic feedback on UI mockups with large language models*, CHI 2024. [arXiv](https://arxiv.org/abs/2403.13139), [PDF](https://people.eecs.berkeley.edu/~bjoern/papers/duan-heuristic-chi2024.pdf) | 2024-03-19 | GPT-4 Figma plugin; heuristic evaluation of mockups from JSON plus guidelines. 51 UIs, 3 guideline sets; 12 experts identified violations on 12 UIs. | Useful for catching subtle errors and improving text; usefulness dropped over iterations; imperfect but usable. |
| Duan et al., *UICrit: Enhancing automated design evaluation with a UI critique dataset*, UIST 2024. [arXiv](https://arxiv.org/abs/2407.08850), [repo](https://github.com/google-research-datasets/uicrit) | 2024-07 (repo push 2024-11-19) | Dataset + few-shot/visual prompting. | Few-shot and visual prompting improved LLM critique (the paper reports a 55% gain **[from abstract-level summary; confirm]**). Dataset details in 1.7. |
| Duan, Chen, Hartmann, Li, *Visual prompting with iterative refinement for design critique generation*. [arXiv](https://arxiv.org/abs/2412.16829) | 2024-12-22 (v2 2025-05) | Iterative critique + bounding-box refinement, Gemini-1.5-pro / GPT-4o. | Experts preferred it over baseline; closed ~50% of the gap to humans on one metric; a large gap to experts remains. |
| Wu et al., *UIClip: A data-driven model for assessing user interface design*, UIST 2024. [arXiv](https://arxiv.org/abs/2404.12500), [models](https://huggingface.co/collections/biglab/uiclip-uist-2024) | 2024-04 | CLIP fine-tuned on 2.3M UIs with synthetic + designer ratings; scores design quality given screenshot + description. | Best agreement with 12 designers' rankings among baselines. Model card says MIT. Possible learned "overall quality" prior, not explainable per heuristic. |
| Guerino et al., *Can GPT-4o evaluate usability like human experts?*, INTERACT 2025. [arXiv](https://arxiv.org/abs/2506.16345) | 2025-06-19 | GPT-4o on screenshots of one web system vs. HCI experts. | **21.2%** of expert issues found; 27 new issues; notable false positives (24.3% reported in a snippet **[confirm]**). Better at H2/H8, worse at H3/H7 (control, flexibility, efficiency). |
| Zhong, McDonald, Hsieh, *Synthetic heuristic evaluation*. [arXiv](https://arxiv.org/abs/2507.02306) | 2025-07-03 | Multimodal LLM vs. 5 experienced practitioners on 2 apps. | AI found 73%/77% of issues vs. 57%/63% for humans; good at layout; weak at component recognition, conventions and cross-screen violations; stable across time/accounts. Small sample; contrasts with Guerino. |
| *Will AI also replace inspectors?* [arXiv](https://arxiv.org/abs/2510.17056) | 2025-10 | 4 inspectors vs. GPT-4o and Gemini 2.5 Flash on a prototype. | Humans had best precision and coverage; AI found novel defects but with more false positives and duplicates; low recall on both sides. |
| Platt, Luchs, Nizamani, *Catching UX flaws in code: Leveraging LLMs to identify usability flaws at the development stage*, IEEE VL/HCC 2025. [arXiv](https://arxiv.org/abs/2512.04262) | 2025 (arXiv 2025-12-03) | GPT-4o over zipped HTML/CSS/JS of 30 open-source sites; 3 runs per site; 10 heuristics. | **Run-to-run** issue presence: pairwise kappa 0.47–0.53, Fleiss kappa 0.50, exact agreement ~84%. Severity: weighted kappa 0.60–0.67 but **exact agreement only ~56%**. Krippendorff's alpha reported as about 0 (-0.000234 for presence), inconsistent with the kappas and unexplained. Temperature not reported. The only paper I found that directly measures what we plan to report. |
| Luera et al., *MLLM as a UI judge: Benchmarking multimodal LLMs for predicting human perception of user interfaces*. [arXiv](https://arxiv.org/abs/2510.08783) | 2025-10-09 | GPT-4o, Claude, Llama vs. crowdsourced ratings on 30 UIs; Likert + pairwise. | Aligns on some factors, diverges on others; a later paper summarises it as weak on ease of use. Benchmark data released; paper CC BY-NC-SA 4.0; data licence **[unverified]**. |
| Lu, Wang et al., *UXAgent* (CHI EA 2025). [arXiv 2502.12561](https://arxiv.org/abs/2502.12561), [arXiv 2504.09407](https://arxiv.org/abs/2504.09407) | 2025-02 / 2025-04 (v3 2025-09) | Thousands of LLM personas drive a real browser through a simplified-HTML connector; qualitative, quantitative and video output. | Simulated usability testing. Evaluated only by 5 UX researchers' impressions. |
| Tan, Lim et al., *Avenir-UX* (arXiv title also "OpeFlo"). [arXiv](https://arxiv.org/abs/2604.09581), [repo](https://github.com/Onflow-AI/Avenir-UX) (Apache-2.0) | 2026-04 | GUI-grounded agent on live pages; per-step SEQ, SUS, think-aloud. | Interaction-based UX evaluation with standard questionnaires. Agent-reported SEQ/SUS, not measured signals. |
| Bougie et al. (Woven by Toyota), *PerceptUI: LLM agents as human-aligned synthetic users for UI/UX evaluation*, EMNLP 2026 Industry. [arXiv](https://arxiv.org/abs/2606.05697), [ACL](https://aclanthology.org/2026.emnlp-industry.22/) | 2026-06-04 | Persona-conditioned prediction of individual survey answers from screenshots, fine-tuned on human decisions. | Reports human-level performance on several tasks and calibrated population distributions (self-reported). |
| Peng et al., *DesignPref*. [arXiv](https://arxiv.org/abs/2511.20513) | 2025-11 | 12k pairwise preferences from 20 designers on generated UIs. | Shows designers disagree substantially; argues for personalised preference models. |
| *AUV-Bench*, UI aesthetic scoring/diagnosis/repair, 44 professional designers. [arXiv](https://arxiv.org/pdf/2609.34854) | 2026-09 **[ID and date unverified]** | Benchmark. | Possible aesthetics calibration source; check licence. |
| *UI-Bench*. [arXiv](https://arxiv.org/pdf/2508.20410) | 2025-08 | Expert pairwise preferences for text-to-app tools. | Authors dropped automated image proxies as primary metrics because their alignment with human preference was weak. A useful caution for our aesthetics scores. |

**Overall reading of the literature:** LLMs are good at producing plausible critiques, mediocre at recall against experts, and inconsistent on severity. Results vary widely by setup (screenshots vs. code, one system vs. many). Nobody combines measured signals with LLM judgment per heuristic, and only Platt et al. reports run-to-run agreement.

### 1.7 Datasets usable for calibration

| Dataset | Content | Human labels | Licence | Fit for us |
|---|---|---|---|---|
| **UICrit** ([repo](https://github.com/google-research-datasets/uicrit), [paper](https://arxiv.org/abs/2407.08850)) | 1,000 Rico mobile screens; 11,344 critiques with bounding boxes; 3 annotators per screen (release is ~3x the paper version). | aesthetics 1–10, learnability 1–5, efficiency 1–5, usability 1–10, overall quality 1–10. Comment source marked human / LLM (Gemini) / both. | Repo README: **CC BY 4.0** (the GitHub licence field is empty; the paper PDF is CC BY-ND). | Best available multi-rater usability/aesthetic ratings. Mobile screenshots only, so DOM signals need Rico view hierarchies. Use for inter-rater ceilings and for the LLM-judge part. |
| **Rico** ([site](http://www.interactionmining.org/rico.html), [retrospective](https://research.google/pubs/an-early-rico-retrospective-three-years-of-uses-for-a-mobile-app-dataset/)) | ~72k screens, 9.7k Android apps, with view hierarchies (Deka et al., UIST 2017). | none (structure only). | Reported as CC BY 4.0 by the [Voxel51 mirror](https://docs.voxel51.com/dataset_zoo/datasets_hf/rico.html) **[official statement unverified]**. Derivatives: rico_semantics CC BY-SA 4.0 ([repo](https://github.com/google-research-datasets/rico_semantics)). | Pairs with UICrit. |
| **WebUI** ([repo](https://github.com/js0nwu/webui), [site](https://uimodeling.github.io), CHI 2023) | ~400k web pages: screenshots at several viewports, accessibility tree, computed styles, boxes. | none. | **Custom research terms** (CMU; screenshots may be copyrighted; user indemnifies CMU; commercial employers bound). Not an open licence; fine for internal research, risky to redistribute. | Reference corpus for percentile-based thresholds of DOM/visual signals. Do not redistribute screenshots. |
| **Reinecke & Gajos 2014** ([paper](https://kgajos.seas.harvard.edu/papers/reinecke14visual.pdf)) | 430 website screenshots. | ~2.4M visual-appeal ratings (1–9) from ~40k people with demographics. | Described as public; licence **[unverified]**. | Calibrate colourfulness/complexity signals. Old (2013-era) sites. |
| **UEyes** ([Zenodo](https://zenodo.org/record/8010312), [arXiv](https://arxiv.org/abs/2402.05202), CHI 2023) | 1,980 screenshots (web, desktop, mobile, poster), 62 participants. | eye-tracking fixations/saliency. | **CC BY 4.0**. | Validate any attention/visual-hierarchy signal (e.g. "is the primary action salient?"). |
| **MLLM-as-UI-judge benchmark** ([arXiv](https://arxiv.org/abs/2510.08783)) | 30 UIs. | crowdsourced Likert + pairwise on several UI factors. | **[unverified]** | Small; good for checking our LLM-judged items. |
| **DesignPref** ([arXiv](https://arxiv.org/abs/2511.20513)) | Generated UIs. | 12k pairwise designer preferences. | **[unverified]** | Aesthetics only. |
| **UIClip data/models** ([HF](https://huggingface.co/collections/biglab/uiclip-uist-2024)) | 2.3M UIs, mostly synthetic ratings. | some designer ratings. | Model MIT per model card; data **[unverified]**. | A learned baseline to compare against. |
| **VSGUI10K** ([repo](https://github.com/aalto-ui/VSGUI10K), MIT) | GUI visual-search trials. | search times/eye data. | MIT (code; check data). | Validate findability/clutter signals against search time. |

**No dataset has per-heuristic expert severity labels on live, interactive web pages.** That is the dataset we would need to build (section 5.2).

---

## 2. Open-source tools

### 2.1 Established measurement engines (adjacent, not heuristic scoring)

| Tool | Licence | Activity | What it does | Relevance |
|---|---|---|---|---|
| [axe-core](https://github.com/dequelabs/axe-core) (Deque) | MPL-2.0 | pushed 2026-12-04, ~8k stars | In-page WCAG rule engine; rules tagged (wcag2a, best-practice…), each result with nodes, selectors, impact, help URL; "incomplete" for needs-review. | The model to copy: in-browser, open, tagged rule catalogue with evidence per node and an explicit "needs review" state. Deque reports that axe-core finds 57.38% of issues by volume in first-time audits (13k+ pages, ~300k issues) — [report](https://www.deque.com/automated-accessibility-coverage-report/); vendor data, and it notes the 20–30% figure counts success criteria rather than issues. Covers part of Nielsen H4 and others through accessibility. |
| [Lighthouse](https://github.com/GoogleChrome/lighthouse) | Apache-2.0 | pushed 2026-12-04, ~31k stars | Performance (LCP, CLS, TBT), accessibility (axe subset), best practices, SEO; weighted category scores. | Weighted scoring precedent; performance metrics feed H1 (visibility of system status: response time). No usability heuristics. |
| [pa11y](https://github.com/pa11y/pa11y) | **LGPL-3.0** | pushed 2026-11-16, ~4.6k stars | Runs HTML_CodeSniffer/axe via Puppeteer; supports scripted "actions" before testing. | Precedent for pre-test interaction scripts. LGPL: do not vendor code into an MIT package. |
| [IBM Equal Access](https://github.com/IBMa/equal-access) | Apache-2.0 | pushed 2026-11-13 | Accessibility rules engine, browser extension, CI tools; rules mapped to requirements with "needs review" levels. | Second model for rule metadata and review states. |
| [AIM](https://github.com/aalto-ui/aim) | MIT | 2023-06-11 | See 1.3. | Port metrics. |
| [UXCheck](https://github.com/cgallello/UXCheck) | GPL-2.0 | 2017-05-09 | Chrome extension to annotate a manual Nielsen heuristic evaluation. | Manual annotation only; abandoned. |

### 2.2 Agent skills, MCP servers and CLIs for UX review (2025–2026)

Found via GitHub search (`nielsen heuristics`, `heuristic evaluation`, `ux audit`, `ux review mcp`, `ux audit mcp`, `ux audit skill claude`), the official MCP registry (`registry.modelcontextprotocol.io`, searched for ux/usability/heuristic/nielsen/design review/accessibility) and npm search, all on 2026-12-04. Star counts and dates come from the GitHub/npm APIs. The official MCP registry returned **no** Nielsen/UX-heuristic servers; it holds many WCAG/axe-based accessibility servers (e.g. `com.lazynext/accessibility-checker`, "75-rule manifest, weighted score").

**A. Closest in spirit (some deterministic measurement or evidence on rendered pages)**

| Project | Licence | Date | Approach | How it differs from our plan |
|---|---|---|---|---|
| [sh4wty1/squint-mcp](https://github.com/sh4wty1/squint-mcp) | MIT | 2026-10-20 | MCP, Playwright; crosses DOM/CSS with painted pixels. Checks: text clipped, real contrast sampled from pixels (WCAG 1.4.3), offscreen overflow, etc.; design-token extraction; evidence crops. | Visual-defect detector, not heuristic scoring; no catalogue citations, coverage or agreement. Its pixel-sampled contrast technique is worth adopting. |
| [ux-audit-mcp](https://www.npmjs.com/package/ux-audit-mcp) ([repo](https://github.com/MUZEEBURRAHAMAN/AI-ux-audit-assistant)) | MIT | npm 0.4.0, 2026-08-30 | Server makes no AI calls; Claude analyses screenshots per "skill pack"; a deterministic gate validates findings (schema, bbox sanity, confidence >= 0.6, IoU dedupe). | Deterministic only in validating the format of LLM findings; judgments are all LLM; screenshot-based. |
| [PaulKinlan/web-uplift](https://github.com/PaulKinlan/web-uplift) | Apache-2.0 | 2026-12-04 | Agent skill + CDP evidence CLI; six outcome scores 0–100 (incl. Usability, Inclusivity); JSON schema for findings; before/after verification. README: "There is no hard-coded check runner … the model is the auditor." | Rich browser evidence, but the model scores. No calibration or agreement. Under active development; a well-known author (Chrome DevRel). |
| [MigoXLab/webqa-agent](https://github.com/MigoXLab/webqa-agent) | Apache-2.0 | 2026-07-02, ~240 stars | Autonomous browser agent auditing performance, functionality, UX, security. | Functional QA plus LLM UX opinions. |
| [Onflow-AI/Avenir-UX](https://github.com/Onflow-AI/Avenir-UX) | Apache-2.0 | 2026 | Research agent; see 1.6. | Simulated-user SEQ/SUS. |
| [VertaaUX](https://vertaaux.ai) + [agent-skills](https://github.com/VertaaUX/agent-skills) (MIT skills; hosted service) | skills MIT, service closed | 2026-06-04 | "90+ automated checks" across UX, accessibility, clarity, conversion; "rule-level evidence and selectors"; CLI, CI gate, MCP. | Closed scoring engine; method not published; no validation claims ("validate high-stakes decisions with analytics…"). Free audit, no signup; paid tiers **[unverified]**. |
| [Verifux/verifux-mcp](https://github.com/Verifux/verifux-mcp) | MIT | 2026-11-05 | "UX and AI-agent readiness snapshot"; band + pass rate. | Agent-readiness focus. |
| [denysosadchyi/ux-auditor](https://github.com/denysosadchyi/ux-auditor) | none stated | 2026-04-23 | Playbook + Claude skills + Playwright capture + DOM-accurate annotation. | Human-in-the-loop consulting toolkit. |
| [tomiabe/polish](https://github.com/tomiabe/polish), [HyperWitchneptune/resp-polish](https://github.com/HyperWitchneptune/resp-polish) | — | 2026-11 | "Evidence-based UI reviews": LLM over source + optional screenshots; weighted score (critical −22, serious −9, moderate −3). | LLM judgments with deduction scoring; no measurement or calibration. |
| [nuxt-ui-scan](https://www.npmjs.com/package/nuxt-ui-scan) | MIT | 2026-08-11 | 39 deterministic AST rules, 0–100 score, `--fail-under`. | Static source code, framework-specific. |

**B. LLM-only Nielsen/UX audit skills and MCP servers (prompt + checklist)**

| Project | Licence | Date | Notes |
|---|---|---|---|
| [mastepanoski/claude-skills](https://github.com/mastepanoski/claude-skills) (npm `@mastepanoski/claude-skills`, listed on [skills.sh](https://skills.sh/mastepanoski/claude-skills)) | MIT | 2026-10-29, 75 stars | 14 skills: Nielsen, WCAG, Norman, "ux-audit-rethink". Prompts. |
| [elsahafy/ux-mcp-server](https://github.com/elsahafy/ux-mcp-server) (npm) | MIT | 2026-04-01, 40 stars | 28 knowledge resources (Nielsen, WCAG…), 23 "analysis tools", 4 prompts. Knowledge server. |
| [synthuxapp/synthux](https://github.com/synthuxapp/synthux) ([Chrome Web Store](https://chromewebstore.google.com/detail/synthux/cgldigellmojaejmnhjhpbfccncbmnhm)) | MIT | 2026-11-23 | **Open-source Chrome extension + MCP server (16 tools)** evaluating pages with synthetic personas and Nielsen's 10, using local (Ollama, Chrome built-in Gemini Nano, Apple FoundationModels) or cloud LLMs; JSON rule packs. The closest match in *form factor* (extension + MCP + rule packs + heuristics), but scoring is LLM-only. |
| [45ck/hci-review-skill](https://github.com/45ck/hci-review-skill) | MIT | 2026-11-22 | 41 HCI review skills (heuristic eval, cognitive walkthrough, …). |
| [EliaAlberti/ux-audit-skill](https://github.com/EliaAlberti/ux-audit-skill) | MIT | 2026-06-12 | Screenshot audits graded against 16 named frameworks with severity and citations. |
| [Ashutos1997/claude-design-auditor-skill](https://github.com/Ashutos1997/claude-design-auditor-skill) | none | 2026-05-17, ~99 stars | 19 design rules. |
| [phazurlabs/sumi](https://github.com/phazurlabs/sumi) | Apache-2.0 | 2026-11-25 | 43 UX skills, 168 references, "anti-slop engine". |
| [uxuiprinciples/agent-skills](https://github.com/uxuiprinciples/agent-skills), [keysjoao/laws-of-ux-skills](https://github.com/keysjoao/laws-of-ux-skills), [trevorgrogers/ux-designer-skills](https://github.com/trevorgrogers/ux-designer-skills), [mengxuebi-mush/ux-heuristic-evaluation](https://github.com/mengxuebi-mush/ux-heuristic-evaluation), [starbooze/design-heuristics-skill](https://github.com/starbooze/design-heuristics-skill), [AslanMazhidov/design-review-skill](https://github.com/AslanMazhidov/design-review-skill), [wonjyou/design-audit](https://github.com/wonjyou/design-audit), [heurilens/ux-heuristics-checklist](https://github.com/heurilens/ux-heuristics-checklist), [mobile-ux-audit](https://www.npmjs.com/package/mobile-ux-audit), [Tools2U/AI-Website-Audit-CLI](https://github.com/Tools2U/AI-Website-Audit-CLI) | mixed | 2025–2026 | Prompt/checklist skills; some use Playwright/Chrome DevTools MCP for screenshots. |
| [uxpilot-ai/uxpilot-mcp](https://github.com/uxpilot-ai/uxpilot-mcp), [corexi-mcp](https://github.com/baranbdrr/corexi-mcp), [whyusersleave-plugin](https://github.com/rdoyle99/whyusersleave-plugin) | — | 2026 | Thin MCP fronts for hosted commercial reviewers. |

**Takeaway for 2.2:** the "Nielsen audit for agents" label is saturated, and naming and positioning must not collide with it. No project I found combines (a) a cited, versioned rule catalogue mapped to heuristics, (b) in-page measurement with per-element evidence, (c) safe interaction probes, (d) published calibration, and (e) run-to-run agreement reporting.

---

## 3. Commercial products

| Product | What it measures | Evidence-backed or LLM? | Validation claims | Price (rough) |
|---|---|---|---|---|
| **Baymard UX-Ray 2.0** ([product](https://baymard.com/product/ux-ray/v1-backup), [method](https://baymard.com/blog/ai-heuristic-evaluations), [2026 progress](https://baymard.com/blog/ux-ray-progress-2026), [NN/g interview](https://www.nngroup.com/articles/baymard-ai-tool-accuracy/)) | E-commerce guideline compliance (pattern presence/quality) on live sites and design images. | **Hybrid**: AI only classifies UI patterns into predefined options; deterministic, research-written logic judges. No generative AI writes judgments. | Self-reported **95% accuracy** vs. Baymard auditors; a guideline is included only after repeatable >= 95%; 79 sites, same screenshots, line-by-line comparison; test setup "beyond $100,000". Coverage reported differently over time: 39 parameters (2025-10), 154 guidelines (~20–25% of 700+, NN/g 2026-01-30), 209 (2026-02-05), 346 heuristics (blog update 2026-05-28). Discovery/recall not reported. | Paid (pricing page; amount **[unverified]**). |
| **Microsoft study cited by Baymard/NN/g** (Ianni & Hillman, 2025-03) | 4 unnamed AI heuristic-evaluation tools vs. a human expert. | — | Accuracy 50/62/67/75%; the 75% tool missed 13 of 16 expert issues. NN/g reports 50–70%. **Primary source not found; only second-hand.** | — |
| **Attention Insight** ([technology](https://attentioninsight.com/technology/), [pricing](https://attentioninsight.com/pricing/)) | Predicted attention heatmaps, AOI attention %, "Clarity" score, focus map; has an MCP. | Saliency model trained on eye-tracking data. | Vendor: 90–96% vs. real eye-tracking (figures vary by page); vendor KB says Clarity 100 is not "best" and there is no gold standard. | ~$23/mo entry up to several hundred €/mo **[sources conflict]**. |
| **Neurons Predict** (absorbed VisualEyes) ([page](https://www.neuronsinc.com/visualeyes-predict), [scores KB](https://knowledge.neuronsinc.com/predict-scores)) | Attention, Cognitive Demand, Focus, Clarity (legacy), engagement. | Model trained on eye-tracking/EEG data. | Vendor claims ~95% accuracy; Cognitive Demand checked against EEG (vendor). | ~$5k/yr ([TrustRadius](https://www.trustradius.com/products/neurons-predict/details)) **[verify]**. |
| **VisualEyes (Loceye)** ([accuracy note](https://visualeyes.notion.site/How-accurate-are-Attention-Maps-5414ce38221e492d9f28f885b786ca8e)) | Attention maps, clarity score. | Saliency model. | Vendor: 84% (Pearson CC) on eye-tracking for 100+ websites. | Now pointed to Neurons. |
| **EyeQuant** ([docs](https://developers.eyequant.com/concepts/predictions-model.md)) | Attention, clarity 0–100, excitingness. | Saliency/perception models. | Vendor docs. | Enterprise **[unverified]**. |
| **UX Pilot** ([AI design review](https://uxpilot.ai/ai-design-review), [AI UX audit](https://uxpilot.ai/ai-ux-audit)) | Usability, accessibility and visual-design review of Figma frames/designs with severities and fixes; persona audit; predictive heatmap; applies fixes and re-reviews. | LLM. | None found. One Capterra review calls the heuristic review handy but shallow. | Freemium SaaS. |
| **Figma** ([AI design review assistant](https://www.figma.com/solutions/ai-design-review-assistant/)) | Marketing page for contextual feedback on layout, hierarchy, accessibility, UX. | LLM. | None. Forum users asked for a built-in heuristic review ([thread](https://forum.figma.com/share-your-feedback-26/figma-ux-audit-52532)). Feature scope **[unverified]**. | In Figma plans. |
| **Uizard "Design Review"** | Heuristic-style design feedback. | LLM. | Only a personal blog describes it **[unverified]**. | Freemium. |
| **AI Design Reviewer** (Figma plugin; [Thoughtworks Radar](https://www.thoughtworks.com/radar/tools/ai-design-reviewer)) | Heuristic evaluations of Figma designs. | LLM. | None. | Plugin. |
| **Maze**, **Hotjar** ([Maze AI guide](https://maze.co/blog/comparing-ai-features/)) | AI for study building, moderation, thematic analysis, summaries (Maze); AI insights over behavioural analytics (Hotjar). | LLM over user data. | — | No heuristic-evaluation feature found. |
| Heurilens, UIXScore, UX Check, Heurio, Heurix ([Product Hunt: Heurilens](https://www.producthunt.com/products/heurilens), [UIXScore](https://www.producthunt.com/posts/uixscore)) | Nielsen + WCAG scoring of URLs/screens. | LLM, apparently. | None. | Small SaaS **[unverified]**. |

**Pattern:** commercial tools either (a) predict attention/clarity from trained saliency models (validated against eye-tracking, but "clarity" is not usability), (b) run LLM critiques without published validation, or (c) — Baymard only — run deterministic rules over AI-classified patterns with a published accuracy gate, in one domain.

---

## 4. Gap analysis

| Capability | Who does it | How well | Gap we can fill |
|---|---|---|---|
| Per-heuristic measured signals with cited thresholds | Nobody for Nielsen's 10. Baymard for its own e-commerce guidelines (closed). AIM for visual metrics (no thresholds, no heuristic mapping). | — | **Open catalogue: heuristic → signal → threshold → citation → measurement method → known blind spots.** |
| Coverage reporting (what share of a heuristic is measured vs. judged vs. out of scope) | axe-core has "incomplete/needs review"; Baymard publishes guideline counts and the share covered. No UX/heuristic tool reports coverage per heuristic. | Partial, a11y only | Per-heuristic, per-page coverage in every report. A heuristic with low coverage must not show a confident score. |
| Calibration against expert ratings | Baymard (95% gate, own auditors, e-commerce). Academic one-offs (Guerino, Zhong, Duan). UIClip trained on designer ratings. | No open tool | A published, repeatable validation study with multiple experts and the data released. |
| Run-to-run reproducibility | Only Platt et al. 2025 (paper). No tool reports it. | — | Report N-run agreement (Fleiss kappa / Krippendorff alpha) for every LLM-judged item; measured items should be deterministic by construction (test it). |
| Live-page interaction probes | Simulated-user agents (UXAgent, Avenir-UX, synthux personas) and pa11y actions. Nobody uses bounded, safe probes as measurement. | Agents are LLM-driven and non-repeatable | Deterministic probes: submit empty/invalid form → is an error shown, near the field, linked by aria-describedby, in text? Click → time to visual feedback. Escape/close on dialogs. Back-button state. Undo availability after destructive actions. |
| Evidence per finding (selector, box, screenshot crop, measured value vs. threshold) | axe-core, squint-mcp, VertaaUX (claimed), ux-audit-mcp (bbox) | Good in a11y | Same standard for every heuristic item, including LLM items (quote the DOM evidence the LLM saw). |
| Open rule catalogue anyone can extend and cite | axe-core (a11y), IBM (a11y). UX: none; synthux has JSON "rule packs" but they are LLM prompts. | — | Versioned catalogue with stable IDs, like axe rule IDs. |
| Separation of "UX score" from "aesthetic taste" | Saliency vendors mix "clarity" into quality; UI-Bench found image proxies weakly aligned with preference. | Weak | Report aesthetics/complexity as descriptive percentiles against a reference corpus, never as a usability pass/fail. |

**Honest assessment of overlap:**
- *Architecture*: Baymard UX-Ray already proves "AI classifies, rules judge, ship a rule only after it meets an agreement gate". Our difference: open, general web (not only e-commerce), organised by Nielsen + other principles, DOM/interaction-based, and reporting coverage and agreement to the user.
- *Form factor*: synthux (Chrome extension + MCP + Nielsen + rule packs, MIT) and web-uplift (agent skill + CDP evidence CLI + 0–100 scores, Apache-2.0) are close in packaging. Both let the model score. If our measured core is not clearly visible in the output, users will see us as another one of these.
- *Visual metrics*: AIM already implements the literature metrics (MIT). Porting beats reinventing, with attribution.

---

## 5. Recommendations

### 5.1 Scoring model and catalogue

1. **Each heuristic's score is a set of signals, each of one of three kinds**, always shown separately:
   - `measured` (deterministic DOM/computed-style/pixel/probe value vs. a cited threshold),
   - `judged` (LLM, with the evidence it was given, N runs, and agreement),
   - `not-assessed` (explicitly listed).
   Report **coverage** = weight of measured + judged signals over the heuristic's defined signal set, and suppress or flag the heuristic score when coverage is low.
2. **Rule metadata** (copy axe-core's discipline): stable ID, heuristic(s), principle source, threshold, threshold citation, citation strength (standard / empirical study / convention / our calibration), measurement method, known false-positive modes, version.
3. **Thresholds worth adopting** (cite primaries; the ones marked [from memory] need checking before release):

| Heuristic | Signal | Threshold | Source |
|---|---|---|---|
| H1 Visibility of system status | Feedback latency after click/submit (probe) | 0.1 s feels instant; 1 s keeps flow; 10 s needs progress indication | Nielsen, *Usability Engineering* (1993), after Miller (1968) — [NN/g response times](https://www.nngroup.com/articles/response-times-3-important-limits/) [from memory] |
| H1 | INP / LCP / CLS | INP <= 200 ms, LCP <= 2.5 s, CLS <= 0.1 ("good") | [web.dev Core Web Vitals](https://web.dev/articles/vitals) [from memory] |
| H1 | Async actions show a busy state (aria-busy, spinner, disabled button) within 1 s | presence | probe + Nielsen limits |
| H2 Match with real world | Reading level of UI text; jargon/code-like strings in labels; date/number formats match `lang` | e.g. Flesch/language-specific grade; locale match | Readability formulas (language-dependent; Turkish needs Ateşman) [from memory]; mostly `judged` |
| H3 User control and freedom | Dialogs close with Escape and have a visible close control; focus returns; back-button keeps state; destructive actions have confirm or undo | presence (probe) | [WAI-ARIA APG dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) |
| H4 Consistency and standards | Variety of button styles, font sizes, spacing values, colours (design-token dispersion); link styling consistency; logo links home; conventional placement | dispersion percentiles vs. reference corpus (e.g. WebUI); conventions per [Baymard/NN/g] | Tuch et al. 2012 (prototypicality) [from memory]; calibrate |
| H5 Error prevention | Inputs with `type`/`inputmode`/`autocomplete`, constraints (`required`, `pattern`, `min/max`), labels | presence ratios | [WCAG 1.3.5](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html), [3.3.2](https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html) |
| H6 Recognition over recall | Visible labels (not placeholder-only); persistent navigation; current-location indication (`aria-current`) | presence ratios | WCAG 3.3.2; NN/g placeholder guidance [from memory] |
| H7 Flexibility and efficiency | Target size; keyboard operability; skip links; search present on large sites; Fitts-based distance from primary action | 24×24 CSS px minimum (AA), 44×44 (AAA) | [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) |
| H8 Aesthetic and minimalist design | Feature congestion, subband entropy, edge density, colourfulness, grid quality, white space, element count above the fold; text measure (line length) and line height | percentiles vs. corpus; line length <= 80 chars (AAA), comfortable 45–75 [Bringhurst; from memory]; line height >= 1.5 | Rosenholtz 2007; Hasler & Süsstrunk 2003; Miniukovich & De Angeli 2015; Reinecke 2013; [WCAG 1.4.8](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html), [1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html); contrast [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) 4.5:1 / 3:1 |
| H9 Help users recover from errors | Probe: submit invalid form → error message appears in text, near the field, programmatically linked, not colour-only, focus moves to it or a summary; input preserved | presence | [WCAG 3.3.1](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html), [3.3.3](https://www.w3.org/WAI/WCAG22/Understanding/error-suggestion.html), [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html); message quality is `judged` |
| H10 Help and documentation | Help/FAQ/contact link findable; contextual help on complex fields | presence | Mostly `judged`; low coverage expected and should be reported as such |

Avoid presenting "magic number" laws as thresholds (Miller's 7±2 for menu items, Hick's law cut-offs): the literature does not support fixed cut-offs for UI menus. Use them only as citations for direction, if at all.

4. **Port AIM metrics** that matter for H8 (feature congestion, subband entropy, colourfulness m15, grid quality m21, white space m22, contour density m4) to canvas/OffscreenCanvas in the browser, with MIT attribution. Prefer the metrics AIM rates evidence 3–4.
5. **LLM-judged items**: give the model only structured evidence (DOM excerpt, measured values, cropped screenshot), ask for a fixed-format verdict per item, run N >= 3 (5 is better) at fixed settings, report majority vote plus agreement, and mark items below an agreement floor as "unstable" rather than scoring them. Platt et al. show severity is far less stable than presence, so judge presence and derive severity from measured impact where possible.

### 5.2 Validation study design (the part that would make the claims defensible)

1. **Corpus**: 100–200 live pages, stratified by type (marketing, e-commerce listing/checkout, SaaS dashboard, form-heavy, docs, government) and language (at least EN + TR). Freeze each page with a snapshot (MHTML/WARC plus a recorded probe script) so experts and the tool see the same state. Do not redistribute third-party screenshots publicly unless the licence allows; release URLs + derived features + labels.
2. **Raters**: at least 3 (preferably 5) UX experts per page, working independently with a fixed protocol: per heuristic, presence of violations, located issues (selector/box), severity 0–4 (Nielsen scale), and a 1–7 heuristic-compliance rating. Pay for time; record experience.
3. **Ceilings first**: compute inter-expert agreement (Krippendorff's alpha for the ordinal ratings; issue-matching F1 between experts with a box-overlap/selector-match rule). Hertzum & Jacobsen predict low any-two agreement, so tool–expert agreement must be compared with this ceiling, not with 100%.
4. **Tool metrics**:
   - per measured rule: precision/recall vs. expert-located issues and a confusion matrix, with Baymard-style gating (ship a rule as "scored" only when precision >= a preset bar, e.g. 0.9, across >= N sites; otherwise "advisory");
   - per heuristic score: Spearman correlation and alpha between tool score and mean expert rating, with bootstrap CIs;
   - LLM items: the same, plus run-to-run alpha/Fleiss kappa (N=5);
   - determinism: identical output across repeated runs for measured rules (should be 100%; any drift is a bug or a page-instability signal).
5. **Pre-register** the hypotheses and thresholds (OSF) before collecting expert labels. Hold out a test split by domain so rules tuned on one site cannot leak.
6. **Secondary calibration on existing data**: UICrit (multi-rater usability/aesthetics, CC BY 4.0) for LLM-judged items and rater ceilings; Reinecke & Gajos and UEyes for H8/visual hierarchy signals; WebUI (research terms only) as the reference distribution for percentile thresholds.
7. **Release** the protocol, labels (CC BY 4.0), code and per-rule results. Version the results with the catalogue so every rule's validation figure matches the version that ran.

### 5.3 Features that would set us apart

- Coverage meter per heuristic and overall, shown next to the score.
- Evidence drawer per finding: selector, box, crop, measured value, threshold, citation, rule version.
- Safe probe library with a written safety policy (no real submissions: intercept network on submit, never click elements matching destructive or payment patterns, same-origin only, dry-run mode), and a report of which probes ran.
- Agreement report for judged items (N runs, alpha, unstable items listed).
- Diff mode (before/after) and CI gate on measured rules only (LLM items should never fail a build).
- Reference-corpus percentiles instead of absolute thresholds where the literature has none, stating the corpus and date.
- Export to SARIF/JSON with schema; reuse axe-core results for the accessibility part rather than duplicating rules (axe-core is MPL-2.0: using it as a dependency is fine; copying its files into the MIT package would bring MPL obligations for those files).

### 5.4 Naming and claims cautions

- Do not use "first", "best", "most accurate" or comparisons with named tools in public text (consistent with project policy). Describe what the tool does and link to the validation report.
- Do not publish an accuracy number until our own study produces it, and always state: number of pages, number of experts, inter-expert ceiling, metric, catalogue version, model and settings.
- Avoid the words "validated" or "scientific" for rules whose threshold comes from convention rather than evidence; label citation strength in the catalogue.
- "Nielsen" and "Nielsen Norman Group" are names of a person and a company; describe the tool as evaluating "Nielsen's 10 usability heuristics" and do not imply endorsement. Check NN/g's terms before quoting their heuristic text verbatim; paraphrase with a link.
- The name space is crowded ("UX audit", "heuristic", "polish", "lens", "UX-Ray" is Baymard's product name). Check npm, GitHub, Chrome Web Store and trademarks before choosing a name.
- Mark aesthetics/complexity outputs as descriptive. UI-Bench reports that image-based aesthetic proxies align weakly with expert preference.

---

## 6. Items I could not verify

- Primary source of the March 2025 Microsoft study (Ianni & Hillman) of AI heuristic tools: only second-hand (Baymard, NN/g), with different upper bounds (75% vs. 70%).
- Licence of the Reinecke & Gajos 2014 dataset, the MLLM-as-UI-judge benchmark data, DesignPref, AUV-Bench (its arXiv ID 2609.34854 also looks unusual).
- Official Rico licence statement (only a mirror says CC BY 4.0).
- Pricing for Baymard UX-Ray, Attention Insight (sources conflict), Neurons (~$5k/yr from TrustRadius), EyeQuant, VertaaUX paid tiers.
- Exact feature scope of Figma's AI design review and Uizard "Design Review".
- Guerino et al. false-positive rate (24.3% appears in a search snippet; the abstract says "several").
- UICrit's "55%" improvement figure and Miniukovich & De Angeli's "40%/36% variance explained" figure (snippet level).
- Ngo et al.'s exact list of 14 measures (from memory; full text was restricted).
- Thresholds marked [from memory] in 5.1 (Nielsen response-time limits, Core Web Vitals values, line-length guidance).
- The Krippendorff's alpha ≈ 0 reported by Platt et al. alongside kappa ≈ 0.5 is internally inconsistent in the paper as retrieved; treat that number with care.
