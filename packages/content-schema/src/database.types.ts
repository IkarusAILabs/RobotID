
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            "claim_sources": {
                  Row: {
                    "archived_url": string | null,"claim_id": string,"fetch_mode": "full"|"snippet_only"|"blocked"|"binary_unparsed","fetch_mode_label": string | null,"is_state_linked_media": boolean,"locator": string | null,"published_at": string | null,"publisher": string | null,"quote_verbatim": string,"reference_id": string,"retrieved_at": string,"source_tier": "T1"|"T2"|"T3"|"T4"|"T5","title": string | null,"url": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "claim_references_claim_id_fkey"
      columns: ["claim_id"]
isOneToOne: false
      referencedRelation: "published_claims"
      referencedColumns: ["id"]
    }
                  ]
                },"corrections_log": {
                  Row: {
                    "corrected_version_no": number | null,"id": string | null,"kind": string | null,"logged_at": string | null,"name": string | null,"new_version_no": number | null,"slug": string | null,"summary": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"evidence_profiles": {
                  Row: {
                    "canonical_name": string,"entity_id": string,"kind": "robot"|"model"|"organisation"|"programme"|"software","published_at": string,"slug": string,"snapshot_json": NonNullable<Json>,"snapshot_sha256": string,"version_id": string,"version_no": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"my_settings": {
                  Row: {
                    "analytics_opt_out": boolean,"prefer_2d": boolean,"reduced_motion": boolean,"retrieval_reminders_opt_in": boolean,"show_content_notes": boolean,"text_size": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                           "analytics_opt_out"?: boolean | null,"prefer_2d"?: boolean | null,"reduced_motion"?: boolean | null,"retrieval_reminders_opt_in"?: boolean | null,"show_content_notes"?: boolean | null,"text_size"?: string | null,"user_id"?: string | null
                         }
                        Update: {
                           "analytics_opt_out"?: boolean | null,"prefer_2d"?: boolean | null,"reduced_motion"?: boolean | null,"retrieval_reminders_opt_in"?: boolean | null,"show_content_notes"?: boolean | null,"text_size"?: string | null,"user_id"?: string | null
                         }
                        Relationships: [
                    
                  ]
                },"published_claims": {
                  Row: {
                    "capability_status": "demonstrated"|"claimed"|"target" | null,"confidence_band": "high"|"medium"|"low" | null,"entity_id": string,"evidence_class": "IV"|"MD"|"RD"|"PR"|"UC","id": string,"inference": boolean,"is_allegation_disputed": boolean,"last_verified_at": string | null,"maturity_label_code": string | null,"property": string,"qualifiers_json": NonNullable<Json>,"reverify_due_at": string | null,"show_unverified_label": boolean,"term_type": "technical"|"marketing"|"official","unit": string | null,"valid_from": string | null,"valid_to": string | null,"value_json": NonNullable<Json>,"value_raw_text": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "claims_entity_id_fkey"
      columns: ["entity_id"]
isOneToOne: false
      referencedRelation: "evidence_profiles"
      referencedColumns: ["entity_id"]
    },{
      foreignKeyName: "claims_entity_id_fkey"
      columns: ["entity_id"]
isOneToOne: false
      referencedRelation: "robots"
      referencedColumns: ["id"]
    }
                  ]
                },"robots": {
                  Row: {
                    "canonical_name": string,"deployment_status_code": string | null,"deployment_status_evidenced_on": string | null,"deployment_status_name": string | null,"deployment_status_suffix": string | null,"generation": string | null,"id": string,"last_reviewed_at": string | null,"last_verified_at": string | null,"maturity_label_code": string | null,"maturity_label_name": string | null,"model": string | null,"non_affiliation_name": string | null,"observatory_column": "research"|"experimental"|"commercial"|"operational" | null,"slug": string,"summary": string | null,"trl_band": "trl_8_9"|"trl_5_7"|"trl_3_4"|"trl_1_2_or_nd" | null,"trl_is_editorial_inference": boolean,"use_contexts": ("civil"|"commercial"|"public_safety"|"security"|"defence_policy_level")[],"variant": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "academy_catalogue":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"add_evidence":
{ Args: { "p_company_id": string,"p_confirmed": boolean,"p_fields": Json,"p_path": string,"p_size": number }; Returns: string
                           },
"add_solution_image":
{ Args: { "p_alt_text": string,"p_path": string,"p_rights_confirmed": boolean,"p_solution_id": string }; Returns: string
                           },
"admin_approve_retention":
{ Args: { "p_approver": string,"p_reason": string }; Returns: undefined
                           },
"admin_companies":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_company_invites":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_dp_requests":
{ Args: { "p_include_closed"?: boolean,"p_queue": string }; Returns: Json
                           },
"admin_erase_on_request":
{ Args: { "p_request_id": string }; Returns: boolean
                           },
"admin_handle_dp_request":
{ Args: { "p_id": string,"p_identity": string,"p_identity_method"?: string,"p_owner"?: string }; Returns: undefined
                           },
"admin_invite_company":
{ Args: { "p_email": string }; Returns: string
                           },
"admin_invite_reader":
{ Args: { "p_email": string }; Returns: string
                           },
"admin_log_dp_request":
{ Args: { "p_account_email"?: string,"p_channel": string,"p_contact_email"?: string,"p_details"?: string,"p_kind": string,"p_received_on": string }; Returns: string
                           },
"admin_marketplace":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_registration":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_retention":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_set_company_suspended":
{ Args: { "p_company_id": string,"p_note": string,"p_suspended": boolean }; Returns: boolean
                           },
"admin_set_marketplace_mode":
{ Args: { "p_confirmed"?: (string)[],"p_mode": string,"p_reason": string,"p_reference"?: string,"p_scope"?: string }; Returns: string
                           },
"admin_set_registration_mode":
{ Args: { "p_mode": string,"p_reason": string }; Returns: string
                           },
"admin_set_retention_enabled":
{ Args: { "p_enabled": boolean,"p_reason": string }; Returns: undefined
                           },
"admin_set_retention_periods":
{ Args: { "p_periods": Json,"p_reason": string }; Returns: undefined
                           },
"admin_unused_evidence":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"admin_unused_media":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"admin_update_dp_request":
{ Args: { "p_extended_until"?: string,"p_extension_reason"?: string,"p_id": string,"p_outcome_note"?: string,"p_response_channel"?: string,"p_status": string }; Returns: undefined
                           },
"admin_withdraw_company_invite":
{ Args: { "p_invite_id": string }; Returns: boolean
                           },
"admin_withdraw_invite":
{ Args: { "p_id": string }; Returns: boolean
                           },
"answer_company_invite":
{ Args: { "p_accept": boolean,"p_invite_id": string }; Returns: string
                           },
"assessed_checks":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cancel_pending_deletion":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"cancel_submission":
{ Args: { "p_version_id": string }; Returns: (string)[]
                           },
"case_studies":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"case_study":
{ Args: { "p_slug": string }; Returns: Json
                           },
"change_company_role":
{ Args: { "p_company_id": string,"p_role": string,"p_user_id": string }; Returns: boolean
                           },
"company_assurance":
{ Args: { "p_company_id": string }; Returns: Json
                           },
"company_enquiries":
{ Args: { "p_company_id": string,"p_page": number }; Returns: Json
                           },
"company_enquiry":
{ Args: { "p_enquiry_id": string }; Returns: Json
                           },
"company_solutions":
{ Args: { "p_company_id": string }; Returns: Json
                           },
"company_workspace":
{ Args: { "p_company_id": string }; Returns: Json
                           },
"concept_image_is_public":
{ Args: { "p_path": string }; Returns: boolean
                           },
"create_company":
{ Args: { "p_country_code": string,"p_name": string }; Returns: string
                           },
"create_solution":
{ Args: { "p_company_id": string,"p_name": string }; Returns: string
                           },
"delete_company":
{ Args: { "p_company_id": string,"p_name": string }; Returns: boolean
                           },
"delete_my_account":
{ Args: { "p_confirmation": string }; Returns: undefined
                           },
"delete_solution":
{ Args: { "p_name": string,"p_solution_id": string }; Returns: (string)[]
                           },
"evidence_file":
{ Args: { "p_document_id": string }; Returns: Json
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"featured_case_study":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"find_account_by_email":
{ Args: { "p_email": string }; Returns: string
                           },
"grant_staff_role":
{ Args: { "p_capabilities"?: (string)[],"p_role": string,"p_user_id": string }; Returns: string
                           },
"invite_company_member":
{ Args: { "p_company_id": string,"p_email": string,"p_role": string }; Returns: string
                           },
"listing_image_is_public":
{ Args: { "p_path": string }; Returns: boolean
                           },
"maintenance_state":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"marketplace_frameworks":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"marketplace_listing":
{ Args: { "p_slug": string }; Returns: Json
                           },
"marketplace_listings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"marketplace_open":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"member_document":
{ Args: { "p_slug": string }; Returns: Json
                           },
"member_documents":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_achievements":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_case_reflection":
{ Args: { "p_slug": string }; Returns: string
                           },
"my_enquiries":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_marketplace_reports":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_practice_record":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_progress":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_staff_roles":
{ Args: Record<PropertyKey, never>; Returns: {
              "capabilities": (string)[],"granted_at": string,"mfa_verified": boolean,"role": string
            }[]
                           },
"my_workspace":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"object_to_decision":
{ Args: { "p_details": string,"p_suspension_id": string,"p_version_id": string }; Returns: string
                           },
"profile_history":
{ Args: { "p_slug": string }; Returns: Json
                           },
"profile_source_types":
{ Args: { "p_slug": string }; Returns: Json
                           },
"publish_entity":
{ Args: { "p_change_summary": string,"p_id": string,"p_kind": string }; Returns: string
                           },
"published_changes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"published_concept":
{ Args: { "p_slug": string }; Returns: Json
                           },
"published_concepts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"published_models":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"record_age_screen":
{ Args: { "p_client_hint"?: string,"p_date_of_birth": string,"p_screen_version": string,"p_terms_version": string }; Returns: {
              "age_screen_id": string,"outcome": string
            }[]
                           },
"record_consent":
{ Args: { "p_consent_key": string,"p_granted": boolean }; Returns: string
                           },
"record_review":
{ Args: { "p_checklist"?: Json,"p_decision": string,"p_id": string,"p_kind": string,"p_notes"?: string,"p_stage": string }; Returns: string
                           },
"registration_mode":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"remove_company_member":
{ Args: { "p_company_id": string,"p_user_id": string }; Returns: boolean
                           },
"remove_framework_claim":
{ Args: { "p_claim_id": string,"p_revision": number }; Returns: boolean
                           },
"remove_solution_image":
{ Args: { "p_image_id": string }; Returns: string
                           },
"remove_underage_account":
{ Args: { "p_reason_code": string,"p_user_id": string }; Returns: string
                           },
"report_enquiry":
{ Args: { "p_details": string,"p_enquiry_id": string,"p_reason": string }; Returns: string
                           },
"report_error":
{ Args: { "p_body": string,"p_page_path"?: string,"p_slug"?: string }; Returns: undefined
                           },
"report_listing_as_visitor":
{ Args: { "p_details": string,"p_reason": string,"p_slug": string }; Returns: string
                           },
"report_marketplace":
{ Args: { "p_company_id": string,"p_details": string,"p_reason": string,"p_slug": string }; Returns: string
                           },
"request_erasure":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"revoke_staff_role":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"save_case_reflection":
{ Args: { "p_body": string,"p_slug": string }; Returns: boolean
                           },
"save_framework_claim":
{ Args: { "p_claim_id": string,"p_company_id": string,"p_fields": Json,"p_revision": number,"p_solution_id": string }; Returns: string
                           },
"search_solutions":
{ Args: { "p_filters": Json,"p_page": number,"p_query": string }; Returns: Json
                           },
"send_enquiry":
{ Args: { "p_company": string,"p_consent": string,"p_fields": Json,"p_slug": string }; Returns: string
                           },
"set_analytics_opt_out":
{ Args: { "p_opt_out": boolean }; Returns: boolean
                           },
"set_claim_evidence":
{ Args: { "p_claim_id": string,"p_document_ids": (string)[] }; Returns: boolean
                           },
"set_commercial_offer":
{ Args: { "p_fields": Json,"p_last": number,"p_solution_id": string }; Returns: number
                           },
"set_enquiry_status":
{ Args: { "p_enquiry_id": string,"p_from": string,"p_to": string }; Returns: boolean
                           },
"set_main_solution_image":
{ Args: { "p_image_id": string }; Returns: boolean
                           },
"set_my_preferences":
{ Args: { "p_prefer_2d": boolean,"p_reduced_motion": boolean,"p_show_content_notes"?: boolean,"p_text_size": string }; Returns: {
              "prefer_2d": boolean,"reduced_motion": boolean,"show_content_notes": boolean,"text_size": string
            }[]
                           },
"set_production":
{ Args: { "p_fields": Json,"p_last": number,"p_solution_id": string }; Returns: number
                           },
"solution_workspace":
{ Args: { "p_solution_id": string }; Returns: Json
                           },
"staff_directory":
{ Args: Record<PropertyKey, never>; Returns: {
              "capabilities": (string)[],"email": string,"granted_at": string,"granted_by": string,"mfa_enrolled": boolean,"role": string,"user_id": string
            }[]
                           },
"start_assessed_attempt":
{ Args: { "p_quiz_slug": string }; Returns: Json
                           },
"start_practice_attempt":
{ Args: { "p_quiz_slug": string,"p_source_hash": string }; Returns: Json
                           },
"studio_add_claim":
{ Args: { "p_entity_id": string,"p_fields": Json }; Returns: string
                           },
"studio_add_concept_image":
{ Args: { "p_concept_id": string,"p_fields": Json }; Returns: string
                           },
"studio_add_model":
{ Args: { "p_fields": Json }; Returns: string
                           },
"studio_add_reference":
{ Args: { "p_claim_id": string,"p_locator"?: string,"p_quote": string,"p_snapshot_id": string }; Returns: string
                           },
"studio_add_source_snapshot":
{ Args: { "p_archived_url"?: string,"p_fetch_mode": string,"p_published_at": string,"p_publisher": string,"p_text": string,"p_tier": string,"p_title": string,"p_url": string }; Returns: string
                           },
"studio_answer_objection":
{ Args: { "p_answer": string,"p_objection_id": string,"p_upheld": boolean }; Returns: boolean
                           },
"studio_answer_report":
{ Args: { "p_acted": boolean,"p_answer": string,"p_report_id": string }; Returns: boolean
                           },
"studio_archive_model":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_assessed_checks":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_autonomy":
{ Args: { "p_entity_id": string }; Returns: Json
                           },
"studio_capability_nodes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_case_studies":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_check_company":
{ Args: { "p_company_id": string,"p_register": string,"p_revision": number }; Returns: boolean
                           },
"studio_claim_capabilities":
{ Args: { "p_entity_id": string }; Returns: Json
                           },
"studio_concept":
{ Args: { "p_id": string }; Returns: Json
                           },
"studio_concept_images":
{ Args: { "p_concept_id": string }; Returns: Json
                           },
"studio_concept_review":
{ Args: { "p_id": string }; Returns: Json
                           },
"studio_concepts":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_decide_concept":
{ Args: { "p_decision": string,"p_hazard": string,"p_id": string,"p_notes": string,"p_version": string }; Returns: undefined
                           },
"studio_decide_listing":
{ Args: { "p_content_hash": string,"p_note": string,"p_publish": boolean,"p_reasons": (string)[],"p_version_id": string }; Returns: string
                           },
"studio_delete_autonomy":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_delete_claim":
{ Args: { "p_claim_id": string }; Returns: undefined
                           },
"studio_delete_concept_element":
{ Args: { "p_element_id": string }; Returns: undefined
                           },
"studio_delete_concept_panel":
{ Args: { "p_panel_id": string }; Returns: undefined
                           },
"studio_delete_concept_safeguard":
{ Args: { "p_safeguard_id": string }; Returns: undefined
                           },
"studio_delete_member_document":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"studio_enquiry":
{ Args: { "p_report_id": string }; Returns: Json
                           },
"studio_entities":
{ Args: Record<PropertyKey, never>; Returns: {
              "canonical_name": string,"claim_count": number,"id": string,"kind": string,"pending_claims": number,"slug": string,"status": string,"updated_at": string
            }[]
                           },
"studio_entity":
{ Args: { "p_id": string }; Returns: Json
                           },
"studio_entity_placement":
{ Args: { "p_id": string }; Returns: Json
                           },
"studio_error_reports":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_evidence":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_evidence_item":
{ Args: { "p_claim_id": string,"p_document_id": string,"p_version_id": string }; Returns: Json
                           },
"studio_feature_case_study":
{ Args: { "p_featured": boolean,"p_slug": string }; Returns: boolean
                           },
"studio_import_assessed_checks":
{ Args: { "p_import": Json }; Returns: number
                           },
"studio_import_case_studies":
{ Args: { "p_import": Json }; Returns: number
                           },
"studio_import_concept_draft":
{ Args: { "p_doc": Json,"p_id": string }; Returns: undefined
                           },
"studio_import_entity_draft":
{ Args: { "p_doc": Json }; Returns: string
                           },
"studio_import_member_documents":
{ Args: { "p_docs": Json }; Returns: number
                           },
"studio_import_practice_quizzes":
{ Args: { "p_import": Json }; Returns: number
                           },
"studio_link_capability":
{ Args: { "p_claim_id": string,"p_node_slug": string }; Returns: undefined
                           },
"studio_listing":
{ Args: { "p_version_id": string }; Returns: Json
                           },
"studio_listings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_log_correction":
{ Args: { "p_id": string,"p_summary": string }; Returns: string
                           },
"studio_member_documents":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_models":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_objections":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_practice_quizzes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_propose_concept":
{ Args: { "p_fields": Json,"p_id"?: string }; Returns: string
                           },
"studio_publish_concept":
{ Args: { "p_id": string,"p_summary": string,"p_version": string }; Returns: number
                           },
"studio_publish_model":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_record_concept_external_review":
{ Args: { "p_fields": Json,"p_id": string,"p_version": string }; Returns: string
                           },
"studio_record_external_review":
{ Args: { "p_fields": Json,"p_id": string }; Returns: string
                           },
"studio_remove_concept_image":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_remove_listing":
{ Args: { "p_note": string,"p_reasons": (string)[],"p_version_id": string }; Returns: boolean
                           },
"studio_reopen_concept":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"studio_reopen_entity":
{ Args: { "p_correction"?: string,"p_id": string,"p_note": string }; Returns: Json
                           },
"studio_reports":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_require_external_review":
{ Args: { "p_id": string,"p_reason": string,"p_required": boolean }; Returns: undefined
                           },
"studio_reverification_queue":
{ Args: { "p_within_days"?: number }; Returns: Json
                           },
"studio_reverify_claim":
{ Args: { "p_claim_id": string,"p_note": string }; Returns: Json
                           },
"studio_review_asset_licence":
{ Args: { "p_decision": string,"p_id": string }; Returns: undefined
                           },
"studio_review_concept":
{ Args: { "p_fields": Json,"p_id": string,"p_version": string }; Returns: string
                           },
"studio_review_concept_image":
{ Args: { "p_fields": Json,"p_id": string }; Returns: string
                           },
"studio_review_evidence":
{ Args: { "p_checks": (string)[],"p_claim_id": string,"p_document_id": string,"p_note": string,"p_opinion": string,"p_review_hash": string,"p_version_id": string }; Returns: string
                           },
"studio_save_asset_licence":
{ Args: { "p_fields": Json,"p_id"?: string }; Returns: string
                           },
"studio_save_autonomy":
{ Args: { "p_entity_id": string,"p_fields": Json,"p_id"?: string }; Returns: string
                           },
"studio_save_capability_node":
{ Args: { "p_description": string,"p_name": string,"p_slug": string }; Returns: undefined
                           },
"studio_save_concept_element":
{ Args: { "p_concept_id": string,"p_element_id"?: string,"p_fields": Json }; Returns: string
                           },
"studio_save_concept_panel":
{ Args: { "p_concept_id": string,"p_fields": Json,"p_panel_id"?: string }; Returns: string
                           },
"studio_save_concept_perspective":
{ Args: { "p_concept_id": string,"p_fields": Json,"p_perspective": string }; Returns: undefined
                           },
"studio_save_concept_safeguard":
{ Args: { "p_concept_id": string,"p_fields": Json,"p_safeguard_id"?: string }; Returns: string
                           },
"studio_save_entity":
{ Args: { "p_fields": Json,"p_id": string }; Returns: string
                           },
"studio_set_claim_disputed":
{ Args: { "p_claim_id": string,"p_disputed": boolean,"p_note"?: string }; Returns: undefined
                           },
"studio_set_claim_retired":
{ Args: { "p_claim_id": string,"p_reason"?: string,"p_retired": boolean }; Returns: undefined
                           },
"studio_set_concept_main_image":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_set_entity_placement":
{ Args: { "p_body_form": string,"p_category_codes": (string)[],"p_id": string }; Returns: undefined
                           },
"studio_set_error_report_status":
{ Args: { "p_id": string,"p_note"?: string,"p_status": string }; Returns: undefined
                           },
"studio_set_model_checks":
{ Args: { "p_content_policy": string,"p_device_budget": string,"p_id": string }; Returns: undefined
                           },
"studio_set_model_fallback":
{ Args: { "p_alt_text": string,"p_id": string,"p_storage_path": string }; Returns: undefined
                           },
"studio_set_policy_flag":
{ Args: { "p_flag": string,"p_id": string,"p_reader_note"?: string,"p_reason": string,"p_set": boolean }; Returns: undefined
                           },
"studio_set_source_kind":
{ Args: { "p_source_id": string,"p_state_linked": boolean,"p_tier": string }; Returns: undefined
                           },
"studio_settle_concept_evidence":
{ Args: { "p_flag_id": string,"p_note": string }; Returns: undefined
                           },
"studio_sources":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"studio_submit_concept":
{ Args: { "p_id": string }; Returns: undefined
                           },
"studio_withdraw_case_study":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"studio_withdraw_concept":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"studio_withdraw_entity":
{ Args: { "p_id": string,"p_reason": string }; Returns: string
                           },
"submit_case_attempt":
{ Args: { "p_responses": Json,"p_slug": string,"p_version": number }; Returns: Json
                           },
"submit_dp_complaint":
{ Args: { "p_contact_email"?: string,"p_details": string }; Returns: string
                           },
"submit_quiz_attempt":
{ Args: { "p_answers": Json,"p_attempt_id": string }; Returns: Json
                           },
"submit_rights_request":
{ Args: { "p_contact_email"?: string,"p_details"?: string,"p_kind": string }; Returns: string
                           },
"submit_solution":
{ Args: { "p_confirmed": boolean,"p_content_hash": string,"p_solution_id": string }; Returns: string
                           },
"transition_status":
{ Args: { "p_id": string,"p_kind": string,"p_note"?: string,"p_to": string }; Returns: Json
                           },
"two_d_only_profiles":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"update_company":
{ Args: { "p_company_id": string,"p_contact_email": string,"p_country_code": string,"p_description": string,"p_legal_name": string,"p_name": string,"p_registration_number": string,"p_revision": number,"p_summary": string,"p_town": string,"p_website_url": string }; Returns: number
                           },
"update_solution":
{ Args: { "p_fields": Json,"p_revision": number,"p_solution_id": string,"p_terms": (string)[] }; Returns: number
                           },
"update_solution_capabilities":
{ Args: { "p_answers": Json,"p_revision": number,"p_solution_id": string }; Returns: number
                           },
"update_solution_openness":
{ Args: { "p_parts": Json,"p_revision": number,"p_solution_id": string }; Returns: number
                           },
"update_solution_security":
{ Args: { "p_answers": Json,"p_revision": number,"p_solution_id": string }; Returns: number
                           },
"update_solution_specifications":
{ Args: { "p_revision": number,"p_rows": Json,"p_solution_id": string }; Returns: number
                           },
"update_solution_terms":
{ Args: { "p_fields": Json,"p_regions": (string)[],"p_revision": number,"p_solution_id": string }; Returns: number
                           },
"visitor_report_answer":
{ Args: { "p_key": string }; Returns: Json
                           },
"withdraw_company_invite":
{ Args: { "p_invite_id": string }; Returns: boolean
                           },
"withdraw_enquiry":
{ Args: { "p_enquiry_id": string }; Returns: boolean
                           },
"withdraw_evidence":
{ Args: { "p_document_id": string }; Returns: string
                           },
"withdraw_solution":
{ Args: { "p_solution_id": string }; Returns: (string)[]
                           },
"withdrawn_concept":
{ Args: { "p_slug": string }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
