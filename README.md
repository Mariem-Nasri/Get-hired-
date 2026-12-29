# 🎯 GetHired

**Intelligent CV–job matching with semantic search, skill extraction and personalised feedback.**

![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

## Overview

Keyword filters can miss good candidates who describe their skills in different words. GetHired compares the meaning of a CV with a job offer, scores the fit and explains how the CV can improve.

## ✨ Features

- **Semantic matching** between CVs and job offers
- **Skill extraction** and scoring
- **Profile classification:** Good Fit, Potential Fit or No Fit
- **Candidate ranking** and result reports
- **Rematching:** suggests other suitable offers
- **LLM feedback** for each section of the CV

## 🔄 How it works

```mermaid
flowchart TD
    A[CV] --> C[Text processing and skill extraction]
    B[Job offer] --> C
    C --> D[Sentence Transformers embeddings]
    D --> E[FAISS similarity search]
    E --> F[Scoring]
    F --> G{Classification}
    G --> H[Good Fit]
    G --> I[Potential Fit]
    G --> J[No Fit]
    F --> K[Candidate ranking and reports]
    F --> L[Other matching offers]
    F --> M[LLM feedback by CV section]
```

**Embeddings** turn text into vectors, so phrases with similar meanings end up close together. **FAISS** searches those vectors quickly to find the closest matches.

## 🏗 Architecture

```mermaid
flowchart LR
    U[User] --> F[React + TypeScript]
    F --> B[Python backend]
    B --> N[NLP and matching]
    B --> L[LLM]
    N --> V[(FAISS index)]
```

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript |
| Backend | Python |
| Matching | NLP, Sentence Transformers, FAISS |
| Feedback | LLM |

## 🚀 Getting the code

```bash
git clone https://github.com/Mariem-Nasri/Get-hired-.git
cd Get-hired-
```

## 🧭 Limitations

- Matching scores support a decision and should not replace human review.
- Automated screening can carry bias and should be checked for fairness.

## 👩‍💻 Author

**Mariem Nasri** · [GitHub](https://github.com/Mariem-Nasri) · [LinkedIn](https://linkedin.com/in/mariem-nasri-623789298)
