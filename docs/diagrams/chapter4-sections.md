> Superseded: this draft uses the old figure numbers (4.4.1 ... 4.9). The current numbering is in README.md and the book draft F27_812_ref.docx.

# Chapter 4 - Design: sections 4.4 to 4.9 (text for the book)

Figure numbers follow the section numbers (Figure 4.4.1, 4.4.2, 4.5, 4.6.1, 4.7, 4.8, 4.9). The two earlier diagrams that do not belong to the Dr's order, the context diagram and the AI consent flowchart, are kept as supplementary Figures A.1 and A.2 (appendix). The figure files are in `docs/diagrams/exports/` (`all-diagrams.pdf` has them in this order).

## 4.4 Design of the Database (ERD)

### 4.4.1 Entity-Relationship Diagram

The database is a PostgreSQL schema built around the patient. Every record the patient owns (health entries, symptom reports, documents, visit summaries, allergies, AI interactions and translations) belongs to one PATIENT_PROFILES row, and that profile belongs to one USERS account. PATIENT_PROFILES and USERS are therefore the central entities: almost every other table reaches them through a patient_id or user_id. Figure 4.4.1 shows the tables and their relationships. One approved visit summary (VISIT_PREPS) can be shared many times (RECORD_SHARES); each share chooses the documents it exposes (SHARE_DOCUMENTS) and logs every use (SHARE_ACCESS_EVENTS). Documents carry the facts read from them (DOCUMENT_FACTS), and a confirmed fact becomes a health entry. The emergency card (EMERGENCY_CARDS and its scans) and the shared medical library (KNOWLEDGE_SOURCES and KNOWLEDGE_CHUNKS) complete the model.

[Figure 4.4.1: Entity-relationship diagram of the database. - file `1-erd`]

### 4.4.2 Mapping of the Entity-Relationship Diagram

Each entity becomes one table with a surrogate primary key `id` (UUID). A one-to-many relationship becomes a foreign key on the "many" side, for example HEALTH_ENTRIES.patient_id -> PATIENT_PROFILES.id. The many-to-many relationship between shares and documents becomes the junction table SHARE_DOCUMENTS whose primary key is the pair (share_id, document_id). CONTENT_TRANSLATIONS uses a composite primary key (patient_id, source_hash, target_lang) so a translation is stored once per patient, text and language. DOCUMENT_LINKS.target_id is a polymorphic reference: it holds the id of a record, a symptom or an appointment, and link_type tells which table the id belongs to, so it is not a database foreign key. Figure 4.4.2 shows every table as a row of column cells: primary keys are tinted and underlined, foreign keys carry the table they reference, `UQ` marks a unique column and `?` a column that may be NULL. Only selected columns of each table are shown; audit-only columns and the legacy care-centre references are left out.

[Figure 4.4.2: Mapping of the entity-relationship diagram. - file `2-erd-mapping-schema`]

Table 4.3: Mapping of entities to relational tables.

| Entity | Table | Primary key | Foreign keys |
|---|---|---|---|
| User | USERS | id | - |
| Patient Profile | PATIENT_PROFILES | id | user_id -> USERS |
| Auth Token | AUTH_TOKENS | id | user_id -> USERS |
| Document | DOCUMENTS | id | patient_id -> PATIENT_PROFILES |
| Notification | NOTIFICATIONS | id | recipient_user_id -> USERS |
| Document Fact | DOCUMENT_FACTS | id | document_id -> DOCUMENTS |
| Health Entry | HEALTH_ENTRIES | id | patient_id -> PATIENT_PROFILES, source_document_id -> DOCUMENTS, source_fact_id -> DOCUMENT_FACTS |
| Document Link | DOCUMENT_LINKS | document_id, link_type, target_id | document_id -> DOCUMENTS |
| Symptom Report | SYMPTOM_REPORTS | id | patient_id -> PATIENT_PROFILES |
| Visit Prep | VISIT_PREPS | id | patient_id -> PATIENT_PROFILES |
| Patient Allergy | PATIENT_ALLERGIES | id | patient_id -> PATIENT_PROFILES |
| Record Share | RECORD_SHARES | id | patient_id -> PATIENT_PROFILES, prep_id -> VISIT_PREPS |
| Emergency Card | EMERGENCY_CARDS | id | patient_id -> PATIENT_PROFILES |
| Share Document | SHARE_DOCUMENTS | share_id, document_id | share_id -> RECORD_SHARES, document_id -> DOCUMENTS |
| Emergency Card Scan | EMERGENCY_CARD_SCANS | id | card_id -> EMERGENCY_CARDS |
| Share Access Event | SHARE_ACCESS_EVENTS | id | share_id -> RECORD_SHARES |
| AI Interaction | AI_INTERACTIONS | id | patient_id -> PATIENT_PROFILES |
| Content Translation | CONTENT_TRANSLATIONS | patient_id, source_hash, target_lang | patient_id -> PATIENT_PROFILES |
| Knowledge Source | KNOWLEDGE_SOURCES | id | - |
| Knowledge Chunk | KNOWLEDGE_CHUNKS | id | source_id -> KNOWLEDGE_SOURCES |

## 4.5 Class Diagram

The class diagram groups the system into the account classes (User, AuthToken, Notification), the patient record (PatientProfile, HealthEntry, SymptomReport, Document, DocumentFact), the sharing classes (VisitPrep, RecordShare, ShareAccessEvent), the emergency card, and the AI classes (AssistantService and AssistantAction). Attributes follow the database columns and the operations are analysis-level names for what the API and services do. All relationships are associations with multiplicities; the diagram has no inheritance or composition. Figure 4.5 shows the classes and how a PatientProfile owns the record classes.

[Figure 4.5: Class diagram of the system. - file `3-class-diagram`]

## 4.6 Use Case Diagram

### 4.6.1 Primary Use-Case Diagram

The patient is the main actor and performs every account, record, sharing, emergency-card and assistant use case. The clinician has no account and only reads an approved shared summary and the documents granted with it. The first responder has no account and only views the emergency page by scanning the card. The AI services are an external system that takes part in the AI use cases. Reviewing an AI result extends the use case that requested it, so an AI task starts only after the patient consents to run it and its result is applied only if the patient accepts it. An action the assistant proposes is carried out only after the patient approves it. Figure 4.6.1 shows the actors, the use cases and the `<<extend>>` relationships, each pointing to the base use case.

[Figure 4.6.1: Primary use-case diagram of the system. - file `4-use-case-diagram`]

### 4.6.2 Use-Case Scenarios

Table 4.4: Use-case scenario: Prepare and approve a visit summary.

| Field | Description |
|---|---|
| Use case | Prepare and approve a visit summary |
| Actor | Patient |
| Pre-condition | The patient is signed in and has a patient profile. |
| Main flow | 1. The patient opens Prepare visit and optionally picks the events to include. 2. The system loads the patient's own entries, symptoms and linked documents and generates a draft with a reference to the source of every item. 3. The patient edits the summary; each save keeps it as a draft. 4. The patient confirms that the summary is the version they stand behind. 5. The system checks that the summary is not empty and that every source still belongs to the patient, then stores it as approved. |
| Alternative flow | 4a. The patient does not approve: the summary stays a draft and can be edited later. 5a. The summary is empty: the system asks for a reason for the visit or at least one item. 5b. A source was deleted or changed since the last save: the system rejects the approval and asks the patient to review and save again. 3a. The patient edits an approved summary: it returns to draft. |
| Post-condition | The summary is stored as approved with its approval time, or it remains a draft. |

Table 4.5: Use-case scenario: Share a summary by QR code.

| Field | Description |
|---|---|
| Use case | Create a temporary QR share (extends Prepare and approve visit summary) |
| Actor | Patient; Clinician |
| Pre-condition | The patient has an approved visit summary. The clinician has no account. |
| Main flow | 1. The patient chooses the documents to include and the expiry time and confirms the share. 2. The system checks ownership, approval and expiry, stores a frozen snapshot of the approved summary and the document grants, stores only the hash of a random token, and shows the one-time link and QR code. 3. The patient shows the QR code or link to the clinician. 4. The clinician opens the link in a browser. 5. The system finds the share, checks that it is not expired or revoked, logs the access and returns the read-only snapshot. 6. The clinician reads the summary and may open a document that was granted. |
| Alternative flow | 2a. Validation fails: the system shows an error and the patient corrects the choice. 5a. The share is expired or revoked: the system denies access and the clinician sees a denied page. 6a. The patient revokes the share at any time while it is active: the system sets revoked_at and the link stops working. Editing or deleting the summary later does not change an existing share. |
| Post-condition | The clinician has read the snapshot, or access was denied. Every access is recorded. |

Table 4.6: Use-case scenario: Upload a document and review AI suggestions.

| Field | Description |
|---|---|
| Use case | Allow AI to read a document, then review its suggestions |
| Actor | Patient; AI services |
| Pre-condition | The patient is signed in and has uploaded a document. |
| Main flow | 1. The patient allows the AI to read the document; this consent only lets the task run. 2. The system sends the document to the AI services, which return suggested facts. 3. The system stores the suggestions as unreviewed; nothing is added to the record yet. 4. The patient reviews each suggestion. 5. The patient accepts a suggestion; the system turns it into a health entry linked to the source document. |
| Alternative flow | 1a. The patient does not give consent: the document is stored and nothing is read. 2a. The AI services are unavailable or return nothing: the patient adds the entries by hand. 5a. The patient declines a suggestion: the record is unchanged. |
| Post-condition | The record contains only the entries the patient accepted. |

## 4.7 Activity Diagram

The activity diagram follows the whole process of preparing and sharing a visit summary across three swim lanes: the patient, the Naseej system and the clinician. The patient reviews and approves the summary, then confirms a share. The system validates the request: on failure it shows an error and the patient retries, on success it stores the snapshot and the token hash. After the share exists the flow forks into two parallel paths: the clinician opens the link and, if the share is still valid, reads the summary and may open a document; at the same time the patient can revoke the share at any time, under the condition that an active share exists. Figure 4.7 shows the decision points, the failure and retry paths and the fork.

[Figure 4.7: Activity diagram: preparing and sharing a visit summary. - file `5-activity-diagram`]

## 4.8 Sequence Diagram

The sequence diagram shows the messages in order from the user to the interface, the API and the database. The patient only talks to the patient app in the browser, the app calls the Naseej API, and only the API reads or writes PostgreSQL. The clinician uses a separate share page in the browser. The diagram covers approving a summary, creating a share, the clinician opening the link (an `alt` frame for a valid or an expired or revoked share, with an `opt` frame for opening a document) and the patient revoking the share. Figure 4.8 shows the lifelines and messages.

[Figure 4.8: Sequence diagram for approving, sharing and revoking a visit summary. - file `6-sequence-diagram`]

## 4.9 State Diagram

Each state diagram describes one object. A visit summary (VisitPrep) is created as a Draft, becomes Approved when the patient approves it, and returns to Draft when the patient changes it; it can be deleted from either state. A share (RecordShare) is Active from the moment it is created until the patient revokes it (Revoked) or its expiry time passes (Expired); both end states stop the link and the stored snapshot is erased a day later. The association between the two classes is drawn as a separate line, VisitPrep 1 to 0..* RecordShare, not as a transition: editing or deleting the summary later does not change a share that already exists, because the share keeps its own snapshot. Figure 4.9 shows the two diagrams.

[Figure 4.9: State diagrams of the visit summary (VisitPrep) and of a share (RecordShare). - file `7-state-diagram`]

## Supplementary diagrams (appendix)

- Figure A.1: Context diagram of the system - file `8-context-diagram`.
- Figure A.2: Flowchart: an AI task, the patient consent to run it, and the optional acceptance of its result - file `9-ai-consent-flowchart`.
