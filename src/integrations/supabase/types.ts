export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      acts_engineers: {
        Row: {
          added_via: string | null
          bio: string | null
          city: string | null
          created_at: string
          email: string | null
          extra_locations: string[]
          governorate: string | null
          grad_year: number | null
          id: string
          kind: string
          name: string
          phone: string
          photo_url: string | null
          projects: NonNullable<Json>
          qualifications: string | null
          reject_reason: string | null
          services: string[]
          skills: string[]
          specialty: string
          status: string
          tools: string[]
          university: string | null
          updated_at: string
          years_exp: number
        }
        ComputedFields: never
        Insert: {
          added_via?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          extra_locations?: string[]
          governorate?: string | null
          grad_year?: number | null
          id?: string
          kind?: string
          name: string
          phone: string
          photo_url?: string | null
          projects?: NonNullable<Json>
          qualifications?: string | null
          reject_reason?: string | null
          services?: string[]
          skills?: string[]
          specialty: string
          status?: string
          tools?: string[]
          university?: string | null
          updated_at?: string
          years_exp?: number
        }
        Update: {
          added_via?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          extra_locations?: string[]
          governorate?: string | null
          grad_year?: number | null
          id?: string
          kind?: string
          name?: string
          phone?: string
          photo_url?: string | null
          projects?: NonNullable<Json>
          qualifications?: string | null
          reject_reason?: string | null
          services?: string[]
          skills?: string[]
          specialty?: string
          status?: string
          tools?: string[]
          university?: string | null
          updated_at?: string
          years_exp?: number
        }
        Relationships: []
      }
      acts_options: {
        Row: {
          created_at: string
          kind: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          value: string
        }
        Update: {
          created_at?: string
          kind?: string
          value?: string
        }
        Relationships: []
      }
      acts_review_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          resolved: boolean
          review_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          resolved?: boolean
          review_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          resolved?: boolean
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "acts_review_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "acts_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      acts_reviews: {
        Row: {
          comment: string | null
          created_at: string
          engineer_id: string
          hidden: boolean
          id: string
          professionalism: number
          punctuality: number
          quality: number
          rating: number
          request_id: string
          responsiveness: number
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          engineer_id: string
          hidden?: boolean
          id?: string
          professionalism: number
          punctuality: number
          quality: number
          rating: number
          request_id: string
          responsiveness: number
          reviewer_name?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          engineer_id?: string
          hidden?: boolean
          id?: string
          professionalism?: number
          punctuality?: number
          quality?: number
          rating?: number
          request_id?: string
          responsiveness?: number
          reviewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acts_reviews_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "acts_engineers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acts_reviews_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "acts_service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      acts_service_requests: {
        Row: {
          admin_notes: string | null
          attachments: NonNullable<Json>
          city: string | null
          completed_at: string | null
          created_at: string
          customer_id: string | null
          description: string
          engineer_id: string | null
          governorate: string | null
          id: string
          location: string | null
          name: string | null
          phone: string
          review_token: string
          service: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          attachments?: NonNullable<Json>
          city?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string
          engineer_id?: string | null
          governorate?: string | null
          id?: string
          location?: string | null
          name?: string | null
          phone: string
          review_token?: string
          service: string
          status?: string
        }
        Update: {
          admin_notes?: string | null
          attachments?: NonNullable<Json>
          city?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string
          engineer_id?: string | null
          governorate?: string | null
          id?: string
          location?: string | null
          name?: string | null
          phone?: string
          review_token?: string
          service?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "acts_service_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acts_service_requests_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "acts_engineers"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          text_value: string | null
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          text_value?: string | null
          updated_at?: string
          value: number
        }
        Update: {
          key?: string
          text_value?: string | null
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      bot_button_locks: {
        Row: {
          choice: string | null
          context_id: string
          created_at: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          choice?: string | null
          context_id: string
          created_at?: string
          phone?: string | null
        }
        Update: {
          choice?: string | null
          context_id?: string
          created_at?: string
          phone?: string | null
        }
        Relationships: []
      }
      bot_steps: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          kind: string
          list_button: string | null
          options: NonNullable<Json>
          section: string | null
          trigger_id: string | null
          trigger_key: string | null
          trigger_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          kind?: string
          list_button?: string | null
          options?: NonNullable<Json>
          section?: string | null
          trigger_id?: string | null
          trigger_key?: string | null
          trigger_title?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          kind?: string
          list_button?: string | null
          options?: NonNullable<Json>
          section?: string | null
          trigger_id?: string | null
          trigger_key?: string | null
          trigger_title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bot_texts: {
        Row: {
          btn_desc: string | null
          btn_id: string | null
          desc_value: string | null
          key: string
          kind: string
          msg_key: string
          original: string
          place: string | null
          section: string
          sort: number
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          btn_desc?: string | null
          btn_id?: string | null
          desc_value?: string | null
          key: string
          kind?: string
          msg_key: string
          original: string
          place?: string | null
          section?: string
          sort?: number
          updated_at?: string
          value?: string | null
        }
        Update: {
          btn_desc?: string | null
          btn_id?: string | null
          desc_value?: string | null
          key?: string
          kind?: string
          msg_key?: string
          original?: string
          place?: string | null
          section?: string
          sort?: number
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      catalog_categories: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      catalog_chunks: {
        Row: {
          catalog_id: string
          content: string
          created_at: string
          fts: unknown
          id: string
          page: number
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          content: string
          created_at?: string
          fts?: never
          id?: string
          page?: number
        }
        Update: {
          catalog_id?: string
          content?: string
          created_at?: string
          fts?: never
          id?: string
          page?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_chunks_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          active: boolean
          auto_rules: NonNullable<Json>
          category: string
          category_title: string | null
          key: string
          kind: string
          label: string | null
          name: string
          pdf_url: string | null
          price: number | null
          sort: number
          specs: NonNullable<Json>
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_rules?: NonNullable<Json>
          category?: string
          category_title?: string | null
          key: string
          kind?: string
          label?: string | null
          name: string
          pdf_url?: string | null
          price?: number | null
          sort?: number
          specs?: NonNullable<Json>
          unit?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          auto_rules?: NonNullable<Json>
          category?: string
          category_title?: string | null
          key?: string
          kind?: string
          label?: string | null
          name?: string
          pdf_url?: string | null
          price?: number | null
          sort?: number
          specs?: NonNullable<Json>
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      catalog_profiles: {
        Row: {
          catalog_id: string
          specs: NonNullable<Json>
          summary_ar: string
          summary_en: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          specs?: NonNullable<Json>
          summary_ar?: string
          summary_en?: string
          updated_at?: string
        }
        Update: {
          catalog_id?: string
          specs?: NonNullable<Json>
          summary_ar?: string
          summary_en?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_profiles_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: true
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_sync_skips: {
        Row: {
          created_at: string
          reason: string
          source_id: string
          source_rev: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason: string
          source_id: string
          source_rev?: string | null
        }
        Update: {
          created_at?: string
          reason?: string
          source_id?: string
          source_rev?: string | null
        }
        Relationships: []
      }
      catalogs: {
        Row: {
          category_id: string | null
          cover_path: string | null
          created_at: string
          description: string
          file_path: string
          file_sha256: string | null
          id: string
          keywords: string
          language: string
          page_count: number
          source_id: string | null
          source_rev: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          cover_path?: string | null
          created_at?: string
          description?: string
          file_path: string
          file_sha256?: string | null
          id?: string
          keywords?: string
          language?: string
          page_count?: number
          source_id?: string | null
          source_rev?: string | null
          title: string
        }
        Update: {
          category_id?: string | null
          cover_path?: string | null
          created_at?: string
          description?: string
          file_path?: string
          file_sha256?: string | null
          id?: string
          keywords?: string
          language?: string
          page_count?: number
          source_id?: string | null
          source_rev?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "catalog_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_push_tokens: {
        Row: {
          created_at: string
          id: string
          phone: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone: string
          token: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string
          token?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          app_chat: boolean
          blocked: boolean
          bot_paused: boolean
          city: string | null
          created_at: string
          deleted_at: string | null
          hidden_before: string | null
          id: string
          last_at: string
          last_message: string | null
          name: string | null
          notes: string | null
          phone: string
          stage: string
          support_mode: boolean
          system: string | null
          unread: number
        }
        ComputedFields: never
        Insert: {
          app_chat?: boolean
          blocked?: boolean
          bot_paused?: boolean
          city?: string | null
          created_at?: string
          deleted_at?: string | null
          hidden_before?: string | null
          id?: string
          last_at?: string
          last_message?: string | null
          name?: string | null
          notes?: string | null
          phone: string
          stage?: string
          support_mode?: boolean
          system?: string | null
          unread?: number
        }
        Update: {
          app_chat?: boolean
          blocked?: boolean
          bot_paused?: boolean
          city?: string | null
          created_at?: string
          deleted_at?: string | null
          hidden_before?: string | null
          id?: string
          last_at?: string
          last_message?: string | null
          name?: string | null
          notes?: string | null
          phone?: string
          stage?: string
          support_mode?: boolean
          system?: string | null
          unread?: number
        }
        Relationships: []
      }
      messages: {
        Row: {
          created_at: string
          customer_id: string
          direction: string
          file_name: string | null
          id: string
          kind: string
          media_id: string | null
          media_url: string | null
          mime: string | null
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          direction?: string
          file_name?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          media_url?: string | null
          mime?: string | null
          text?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          direction?: string
          file_name?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          media_url?: string | null
          mime?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      monitored_systems: {
        Row: {
          active: boolean
          brand: string
          created_at: string
          customer_name: string
          customer_phone: string
          expected_daily_kwh: number | null
          id: string
          last_seen_at: string | null
          serial: string
          sms_alerts: boolean
          station_id: string
          tariff_per_kwh: number
          weekly_report: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand: string
          created_at?: string
          customer_name?: string
          customer_phone: string
          expected_daily_kwh?: number | null
          id?: string
          last_seen_at?: string | null
          serial?: string
          sms_alerts?: boolean
          station_id: string
          tariff_per_kwh?: number
          weekly_report?: boolean
        }
        Update: {
          active?: boolean
          brand?: string
          created_at?: string
          customer_name?: string
          customer_phone?: string
          expected_daily_kwh?: number | null
          id?: string
          last_seen_at?: string | null
          serial?: string
          sms_alerts?: boolean
          station_id?: string
          tariff_per_kwh?: number
          weekly_report?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          decided_at: string | null
          details: string | null
          id: string
          invoice_no: string | null
          method: string | null
          name: string | null
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          details?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          name?: string | null
          phone: string
          status?: string
        }
        Update: {
          amount?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          details?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          name?: string | null
          phone?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      orders_legacy: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      preset_reports: {
        Row: {
          file_name: string
          kind: string
          path: string
          preset_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          kind: string
          path: string
          preset_title: string
          updated_at?: string
        }
        Update: {
          file_name?: string
          kind?: string
          path?: string
          preset_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          city: string | null
          created_at: string
          created_by_team_id: string | null
          created_via: string | null
          customer_id: string | null
          customer_name: string | null
          id: string
          items: NonNullable<Json>
          notes: string | null
          phone: string | null
          quote_no: string
          total: number
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          created_by_team_id?: string | null
          created_via?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          quote_no?: string
          total?: number
        }
        Update: {
          city?: string | null
          created_at?: string
          created_by_team_id?: string | null
          created_via?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          quote_no?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_created_by_team_id_fkey"
            columns: ["created_by_team_id"]
            isOneToOne: false
            referencedRelation: "user_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      report_requests: {
        Row: {
          azimuth: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          file_name: string | null
          file_path: string | null
          id: string
          kind: string
          lat: number | null
          loads: Json | null
          lon: number | null
          name: string | null
          phone: string
          sent_at: string | null
          status: string
          system_label: string | null
          tilt: number | null
        }
        ComputedFields: never
        Insert: {
          azimuth?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          lat?: number | null
          loads?: Json | null
          lon?: number | null
          name?: string | null
          phone: string
          sent_at?: string | null
          status?: string
          system_label?: string | null
          tilt?: number | null
        }
        Update: {
          azimuth?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          lat?: number | null
          loads?: Json | null
          lon?: number | null
          name?: string | null
          phone?: string
          sent_at?: string | null
          status?: string
          system_label?: string | null
          tilt?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "report_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      station_reports: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          snapshot: NonNullable<Json>
          system_id: string
          week_end: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          id?: string
          snapshot: NonNullable<Json>
          system_id: string
          week_end: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          system_id?: string
          week_end?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_reports_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      station_sms: {
        Row: {
          attempts: number
          body: string
          created_at: string
          error: string | null
          event_key: string
          id: string
          kind: string
          next_attempt_at: string
          phone: string
          status: string
          system_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          created_at?: string
          error?: string | null
          event_key: string
          id?: string
          kind: string
          next_attempt_at?: string
          phone: string
          status?: string
          system_id: string
        }
        Update: {
          attempts?: number
          body?: string
          created_at?: string
          error?: string | null
          event_key?: string
          id?: string
          kind?: string
          next_attempt_at?: string
          phone?: string
          status?: string
          system_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_sms_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      study_sms: {
        Row: {
          code: string
          created_at: string
          customer: string | null
          error: string | null
          id: string
          kind: string
          phone: string
          send_after: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer?: string | null
          error?: string | null
          id?: string
          kind?: string
          phone: string
          send_after?: string | null
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          customer?: string | null
          error?: string | null
          id?: string
          kind?: string
          phone?: string
          send_after?: string | null
          status?: string
        }
        Relationships: []
      }
      support_devices: {
        Row: {
          created_at: string
          device_id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          name: string
          phone: string
        }
        Update: {
          created_at?: string
          device_id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          description: string | null
          device: string | null
          id: string
          issue_type: string | null
          media_id: string | null
          media_type: string | null
          name: string | null
          phone: string
          resolved_at: string | null
          status: string
          ticket_no: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          device?: string | null
          id?: string
          issue_type?: string | null
          media_id?: string | null
          media_type?: string | null
          name?: string | null
          phone: string
          resolved_at?: string | null
          status?: string
          ticket_no?: string
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          device?: string | null
          id?: string
          issue_type?: string | null
          media_id?: string | null
          media_type?: string | null
          name?: string | null
          phone?: string
          resolved_at?: string | null
          status?: string
          ticket_no?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      system_alerts: {
        Row: {
          detail: string
          id: string
          kind: string
          opened_at: string
          resolved_at: string | null
          system_id: string
        }
        ComputedFields: never
        Insert: {
          detail?: string
          id?: string
          kind: string
          opened_at?: string
          resolved_at?: string | null
          system_id: string
        }
        Update: {
          detail?: string
          id?: string
          kind?: string
          opened_at?: string
          resolved_at?: string | null
          system_id?: string
        }
        Relationships: []
      }
      system_daily: {
        Row: {
          day: string
          empty_at: string | null
          expected_kwh: number | null
          pv_kwh: number
          system_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          empty_at?: string | null
          expected_kwh?: number | null
          pv_kwh?: number
          system_id: string
        }
        Update: {
          day?: string
          empty_at?: string | null
          expected_kwh?: number | null
          pv_kwh?: number
          system_id?: string
        }
        Relationships: []
      }
      system_readings: {
        Row: {
          battery_v: number | null
          day_pv_kwh: number | null
          fault_codes: string[]
          grid_kw: number | null
          id: number
          load_kw: number | null
          pv_kw: number | null
          soc: number | null
          system_id: string
          ts: string
        }
        ComputedFields: never
        Insert: {
          battery_v?: number | null
          day_pv_kwh?: number | null
          fault_codes?: string[]
          grid_kw?: number | null
          id?: number
          load_kw?: number | null
          pv_kw?: number | null
          soc?: number | null
          system_id: string
          ts: string
        }
        Update: {
          battery_v?: number | null
          day_pv_kwh?: number | null
          fault_codes?: string[]
          grid_kw?: number | null
          id?: number
          load_kw?: number | null
          pv_kw?: number | null
          soc?: number | null
          system_id?: string
          ts?: string
        }
        Relationships: []
      }
      user_team: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          phone: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      search_catalog_chunks: {
        Args: { lim?: number; q: string }
        Returns: {
          catalog_id: string
          content: string
          page: number
          score: number
          title: string
        }[]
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
