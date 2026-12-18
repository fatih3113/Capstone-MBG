--
-- PostgreSQL database dump
--

\restrict uc2No4AgjBnSF3XJGqze9KaTX1U5Mf6jyOdDvsSfv5dkwK15pOedCCxBljyYoQP

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$;


ALTER FUNCTION public.set_updated_at() OWNER TO postgres;

--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
          BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
          END;
          $$;


ALTER FUNCTION public.update_updated_at_column() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: deliveries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.deliveries (
    id text NOT NULL,
    batch_id text NOT NULL,
    school_id text NOT NULL,
    portions integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'PREPARED'::text NOT NULL,
    sent_at timestamp(3) without time zone,
    received_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    CONSTRAINT deliveries_status_check CHECK ((status = ANY (ARRAY['PREPARED'::text, 'SENT'::text, 'RECEIVED'::text])))
);


ALTER TABLE public.deliveries OWNER TO postgres;

--
-- Name: food_feedbacks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.food_feedbacks (
    id text NOT NULL,
    user_id text NOT NULL,
    food_id text,
    food_name text NOT NULL,
    taste_rating integer,
    texture_rating integer,
    aroma_rating integer,
    portion_rating integer,
    satisfaction_rating integer,
    consumption_status text,
    suggestion text,
    submitted_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.food_feedbacks OWNER TO postgres;

--
-- Name: food_ratings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.food_ratings (
    id text NOT NULL,
    user_id text NOT NULL,
    food_id text,
    food_name text NOT NULL,
    rating integer NOT NULL,
    reason text,
    rated_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.food_ratings OWNER TO postgres;

--
-- Name: food_safety_incidents; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.food_safety_incidents (
    id text NOT NULL,
    sppg_id text NOT NULL,
    school_id text,
    reported_by text NOT NULL,
    incident_date date NOT NULL,
    severity text DEFAULT 'LOW'::text NOT NULL,
    affected_count integer DEFAULT 0 NOT NULL,
    description text NOT NULL,
    status text DEFAULT 'OPEN'::text NOT NULL,
    resolved_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    CONSTRAINT food_safety_incidents_severity_check CHECK ((severity = ANY (ARRAY['LOW'::text, 'MEDIUM'::text, 'HIGH'::text]))),
    CONSTRAINT food_safety_incidents_status_check CHECK ((status = ANY (ARRAY['OPEN'::text, 'INVESTIGATING'::text, 'RESOLVED'::text])))
);


ALTER TABLE public.food_safety_incidents OWNER TO postgres;

--
-- Name: foods; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.foods (
    id text NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    image_url text,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    sppg_id text
);


ALTER TABLE public.foods OWNER TO postgres;

--
-- Name: mbg_menu_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mbg_menu_items (
    id text NOT NULL,
    menu_id text NOT NULL,
    food_id text NOT NULL,
    portion_gram double precision DEFAULT 100 NOT NULL
);


ALTER TABLE public.mbg_menu_items OWNER TO postgres;

--
-- Name: mbg_menus; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mbg_menus (
    id text NOT NULL,
    school_id text NOT NULL,
    date date NOT NULL,
    day_name text NOT NULL,
    sasaran character varying(50),
    image_url text
);


ALTER TABLE public.mbg_menus OWNER TO postgres;

--
-- Name: menu_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.menu_requests (
    id text NOT NULL,
    user_id text NOT NULL,
    menu_name text NOT NULL,
    reason text,
    status text DEFAULT 'received'::text NOT NULL,
    admin_note text,
    submitted_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.menu_requests OWNER TO postgres;

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.notifications (
    id text NOT NULL,
    user_id text NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    type text DEFAULT 'distribution'::text NOT NULL,
    data jsonb,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.notifications OWNER TO postgres;

--
-- Name: nutrition; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.nutrition (
    id text NOT NULL,
    food_id text NOT NULL,
    calories double precision NOT NULL,
    protein double precision NOT NULL,
    carbs double precision NOT NULL,
    fat double precision NOT NULL,
    fiber double precision NOT NULL,
    sugar double precision DEFAULT 0 NOT NULL,
    sodium double precision DEFAULT 0 NOT NULL,
    calcium double precision DEFAULT 0 NOT NULL,
    iron double precision DEFAULT 0 NOT NULL,
    vitamin_c double precision DEFAULT 0 NOT NULL,
    vitamin_a double precision DEFAULT 0 NOT NULL,
    portion_gram double precision DEFAULT 100 NOT NULL,
    cooking_method text,
    data_source text DEFAULT 'TKPI 2017'::text NOT NULL
);


ALTER TABLE public.nutrition OWNER TO postgres;

--
-- Name: procurements; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.procurements (
    id text NOT NULL,
    sppg_id text NOT NULL,
    supplier_name text NOT NULL,
    item_name text NOT NULL,
    quantity numeric(12,2) NOT NULL,
    unit text NOT NULL,
    procured_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notes text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.procurements OWNER TO postgres;

--
-- Name: production_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.production_batches (
    id text NOT NULL,
    sppg_id text NOT NULL,
    batch_date date NOT NULL,
    menu_name text NOT NULL,
    portions_planned integer DEFAULT 0 NOT NULL,
    portions_produced integer DEFAULT 0 NOT NULL,
    qc_status text DEFAULT 'PENDING'::text NOT NULL,
    qc_notes text,
    finished_at timestamp(3) without time zone,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    CONSTRAINT production_batches_qc_status_check CHECK ((qc_status = ANY (ARRAY['PASSED'::text, 'FAILED'::text, 'PENDING'::text])))
);


ALTER TABLE public.production_batches OWNER TO postgres;

--
-- Name: schools; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.schools (
    id text NOT NULL,
    name text NOT NULL,
    level text NOT NULL,
    address text,
    city text,
    sppg_id text
);


ALTER TABLE public.schools OWNER TO postgres;

--
-- Name: sppgs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sppgs (
    id text NOT NULL,
    kode text,
    nama text NOT NULL,
    provinsi text NOT NULL,
    kabupaten_kota text NOT NULL,
    kecamatan text NOT NULL,
    kelurahan_desa text NOT NULL,
    alamat text,
    latitude double precision,
    longitude double precision,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    verification_status text DEFAULT 'APPROVED'::text NOT NULL,
    rejection_reason text,
    verified_by text,
    verified_at timestamp(3) without time zone,
    operational_status text DEFAULT 'ACTIVE'::text NOT NULL,
    suspension_reason text,
    suspended_at timestamp(3) without time zone,
    is_3t boolean DEFAULT false NOT NULL,
    kapasitas_porsi integer,
    penanggung_jawab text,
    kontak text,
    CONSTRAINT sppgs_operational_status_check CHECK ((operational_status = ANY (ARRAY['ACTIVE'::text, 'SUSPENDED'::text, 'INACTIVE'::text]))),
    CONSTRAINT sppgs_verification_status_check CHECK ((verification_status = ANY (ARRAY['PENDING'::text, 'APPROVED'::text, 'REJECTED'::text])))
);


ALTER TABLE public.sppgs OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    password_hash text,
    google_id text,
    auth_provider text DEFAULT 'local'::text NOT NULL,
    reset_token_hash text,
    reset_token_expires timestamp(6) with time zone,
    role text DEFAULT 'student'::text NOT NULL,
    school_id text,
    class text,
    gender text,
    age integer,
    profile_image_url text,
    school_level text,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    sppg_id text,
    allergies text[] DEFAULT ARRAY[]::text[] NOT NULL,
    allergy_other text,
    allergy_filled boolean DEFAULT false NOT NULL,
    account_status text DEFAULT 'ACTIVE'::text NOT NULL,
    CONSTRAINT users_account_status_check CHECK ((account_status = ANY (ARRAY['PENDING'::text, 'ACTIVE'::text, 'REJECTED'::text]))),
    CONSTRAINT users_auth_provider_check CHECK ((auth_provider = ANY (ARRAY['local'::text, 'google'::text]))),
    CONSTRAINT users_allergies_allowed_check CHECK ((allergies <@ ARRAY['kacang'::text, 'telur'::text, 'susu'::text, 'ikan'::text, 'udang'::text, 'gandum'::text, 'kedelai'::text, 'lainnya'::text])),
    CONSTRAINT users_allergy_other_check CHECK (((allergy_other IS NULL) OR ('lainnya'::text = ANY (allergies))))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: deliveries deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_pkey PRIMARY KEY (id);


--
-- Name: food_feedbacks food_feedbacks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_feedbacks
    ADD CONSTRAINT food_feedbacks_pkey PRIMARY KEY (id);


--
-- Name: food_ratings food_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_ratings
    ADD CONSTRAINT food_ratings_pkey PRIMARY KEY (id);


--
-- Name: food_safety_incidents food_safety_incidents_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_safety_incidents
    ADD CONSTRAINT food_safety_incidents_pkey PRIMARY KEY (id);


--
-- Name: foods foods_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.foods
    ADD CONSTRAINT foods_pkey PRIMARY KEY (id);


--
-- Name: mbg_menu_items mbg_menu_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mbg_menu_items
    ADD CONSTRAINT mbg_menu_items_pkey PRIMARY KEY (id);


--
-- Name: mbg_menus mbg_menus_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mbg_menus
    ADD CONSTRAINT mbg_menus_pkey PRIMARY KEY (id);


--
-- Name: menu_requests menu_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.menu_requests
    ADD CONSTRAINT menu_requests_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: nutrition nutrition_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.nutrition
    ADD CONSTRAINT nutrition_pkey PRIMARY KEY (id);


--
-- Name: procurements procurements_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procurements
    ADD CONSTRAINT procurements_pkey PRIMARY KEY (id);


--
-- Name: production_batches production_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.production_batches
    ADD CONSTRAINT production_batches_pkey PRIMARY KEY (id);


--
-- Name: schools schools_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schools
    ADD CONSTRAINT schools_pkey PRIMARY KEY (id);


--
-- Name: sppgs sppgs_kode_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sppgs
    ADD CONSTRAINT sppgs_kode_key UNIQUE (kode);


--
-- Name: sppgs sppgs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sppgs
    ADD CONSTRAINT sppgs_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: deliveries_batch_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX deliveries_batch_id_idx ON public.deliveries USING btree (batch_id);


--
-- Name: deliveries_sent_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX deliveries_sent_at_idx ON public.deliveries USING btree (sent_at);


--
-- Name: food_safety_incidents_sppg_id_incident_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX food_safety_incidents_sppg_id_incident_date_idx ON public.food_safety_incidents USING btree (sppg_id, incident_date);


--
-- Name: food_safety_incidents_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX food_safety_incidents_status_idx ON public.food_safety_incidents USING btree (status);


--
-- Name: foods_sppg_id_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX foods_sppg_id_idx ON public.foods USING btree (sppg_id);


--
-- Name: mbg_menus_school_id_date_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX mbg_menus_school_id_date_key ON public.mbg_menus USING btree (school_id, date);


--
-- Name: notifications_user_id_is_read_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX notifications_user_id_is_read_idx ON public.notifications USING btree (user_id, is_read);


--
-- Name: nutrition_food_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX nutrition_food_id_key ON public.nutrition USING btree (food_id);


--
-- Name: procurements_sppg_id_procured_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX procurements_sppg_id_procured_at_idx ON public.procurements USING btree (sppg_id, procured_at);


--
-- Name: production_batches_sppg_id_batch_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX production_batches_sppg_id_batch_date_idx ON public.production_batches USING btree (sppg_id, batch_date);


--
-- Name: sppgs_provinsi_kabupaten_kota_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sppgs_provinsi_kabupaten_kota_idx ON public.sppgs USING btree (provinsi, kabupaten_kota);


--
-- Name: sppgs_verification_status_operational_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX sppgs_verification_status_operational_status_idx ON public.sppgs USING btree (verification_status, operational_status);


--
-- Name: users_account_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX users_account_status_idx ON public.users USING btree (account_status);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: users_google_id_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX users_google_id_key ON public.users USING btree (google_id);


--
-- Name: users_role_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX users_role_idx ON public.users USING btree (role);


--
-- Name: deliveries trg_deliveries_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_deliveries_updated_at BEFORE UPDATE ON public.deliveries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: food_safety_incidents trg_incidents_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_incidents_updated_at BEFORE UPDATE ON public.food_safety_incidents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: procurements trg_procurements_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_procurements_updated_at BEFORE UPDATE ON public.procurements FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: production_batches trg_production_batches_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_production_batches_updated_at BEFORE UPDATE ON public.production_batches FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: sppgs update_sppgs_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER update_sppgs_updated_at BEFORE UPDATE ON public.sppgs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: deliveries deliveries_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.production_batches(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: deliveries deliveries_school_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: food_feedbacks food_feedbacks_food_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_feedbacks
    ADD CONSTRAINT food_feedbacks_food_id_fkey FOREIGN KEY (food_id) REFERENCES public.foods(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: food_feedbacks food_feedbacks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_feedbacks
    ADD CONSTRAINT food_feedbacks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: food_ratings food_ratings_food_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_ratings
    ADD CONSTRAINT food_ratings_food_id_fkey FOREIGN KEY (food_id) REFERENCES public.foods(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: food_ratings food_ratings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_ratings
    ADD CONSTRAINT food_ratings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: food_safety_incidents food_safety_incidents_reported_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_safety_incidents
    ADD CONSTRAINT food_safety_incidents_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: food_safety_incidents food_safety_incidents_school_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_safety_incidents
    ADD CONSTRAINT food_safety_incidents_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: food_safety_incidents food_safety_incidents_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.food_safety_incidents
    ADD CONSTRAINT food_safety_incidents_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: foods foods_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.foods
    ADD CONSTRAINT foods_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: mbg_menu_items mbg_menu_items_food_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mbg_menu_items
    ADD CONSTRAINT mbg_menu_items_food_id_fkey FOREIGN KEY (food_id) REFERENCES public.foods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: mbg_menu_items mbg_menu_items_menu_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mbg_menu_items
    ADD CONSTRAINT mbg_menu_items_menu_id_fkey FOREIGN KEY (menu_id) REFERENCES public.mbg_menus(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: mbg_menus mbg_menus_school_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mbg_menus
    ADD CONSTRAINT mbg_menus_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: menu_requests menu_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.menu_requests
    ADD CONSTRAINT menu_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: nutrition nutrition_food_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.nutrition
    ADD CONSTRAINT nutrition_food_id_fkey FOREIGN KEY (food_id) REFERENCES public.foods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: procurements procurements_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.procurements
    ADD CONSTRAINT procurements_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: production_batches production_batches_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.production_batches
    ADD CONSTRAINT production_batches_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: schools schools_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.schools
    ADD CONSTRAINT schools_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_school_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_school_id_fkey FOREIGN KEY (school_id) REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_sppg_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_sppg_id_fkey FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ompreng_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE IF NOT EXISTS public.ompreng_logs (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    school_id text NOT NULL,
    sppg_id text,
    pic_user_id text NOT NULL,
    date date NOT NULL,
    received_count integer DEFAULT 0 NOT NULL,
    received_at timestamp(3) without time zone,
    food_condition text DEFAULT 'BAIK'::text NOT NULL,
    received_notes text,
    returned_count integer,
    damaged_count integer DEFAULT 0 NOT NULL,
    missing_count integer DEFAULT 0 NOT NULL,
    returned_at timestamp(3) without time zone,
    returned_notes text,
    status text DEFAULT 'RECEIVED'::text NOT NULL,
    created_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp(3) without time zone NOT NULL,
    CONSTRAINT ompreng_logs_pkey PRIMARY KEY (id),
    CONSTRAINT fk_ompreng_logs_school FOREIGN KEY (school_id) REFERENCES public.schools(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_ompreng_logs_sppg FOREIGN KEY (sppg_id) REFERENCES public.sppgs(id) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_ompreng_logs_pic_user FOREIGN KEY (pic_user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ompreng_logs_school_date ON public.ompreng_logs USING btree (school_id, date);
CREATE INDEX IF NOT EXISTS idx_ompreng_logs_sppg_date ON public.ompreng_logs USING btree (sppg_id, date);
CREATE INDEX IF NOT EXISTS idx_ompreng_logs_pic_user ON public.ompreng_logs USING btree (pic_user_id);


--
-- PostgreSQL database dump complete
--

\unrestrict uc2No4AgjBnSF3XJGqze9KaTX1U5Mf6jyOdDvsSfv5dkwK15pOedCCxBljyYoQP

