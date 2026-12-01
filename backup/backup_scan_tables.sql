--
-- PostgreSQL database dump
--

\restrict 6DlJlyng9z03OsDybsssZWgJbjErXMpzcGgtPWbQuy2sTubb1hCzxQw7cYkvNSA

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

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: daily_nutrition; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.daily_nutrition (
    id text NOT NULL,
    user_id text NOT NULL,
    date date NOT NULL,
    total_calories double precision DEFAULT 0 NOT NULL,
    total_protein double precision DEFAULT 0 NOT NULL,
    total_carbs double precision DEFAULT 0 NOT NULL,
    total_fat double precision DEFAULT 0 NOT NULL,
    total_fiber double precision DEFAULT 0 NOT NULL,
    total_scans integer DEFAULT 0 NOT NULL,
    calories_target double precision DEFAULT 2000 NOT NULL,
    protein_target double precision DEFAULT 60 NOT NULL
);


ALTER TABLE public.daily_nutrition OWNER TO postgres;

--
-- Name: predictions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.predictions (
    id text NOT NULL,
    scan_id text NOT NULL,
    food_id text NOT NULL,
    confidence double precision NOT NULL,
    portion_estimate_gram double precision DEFAULT 100 NOT NULL,
    weight_input_gram double precision,
    calories double precision,
    protein double precision,
    carbs double precision,
    fat double precision
);


ALTER TABLE public.predictions OWNER TO postgres;

--
-- Name: scan_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.scan_history (
    id text NOT NULL,
    user_id text NOT NULL,
    image_url text,
    scanned_at timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    total_calories double precision DEFAULT 0 NOT NULL,
    total_protein double precision DEFAULT 0 NOT NULL,
    total_carbs double precision DEFAULT 0 NOT NULL,
    total_fat double precision DEFAULT 0 NOT NULL,
    total_fiber double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'success'::text NOT NULL,
    akg_target text,
    sensory_data jsonb,
    consumption_data jsonb
);


ALTER TABLE public.scan_history OWNER TO postgres;

--
-- Data for Name: daily_nutrition; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.daily_nutrition (id, user_id, date, total_calories, total_protein, total_carbs, total_fat, total_fiber, total_scans, calories_target, protein_target) FROM stdin;
c7f85ffd-50d1-4739-97b3-a0db99336740	5b7eba2d-33dd-4bf5-8698-dd45213e4764	2026-10-20	350.5	25.3	45	8.2	3.1	1	2000	60
342e256b-4bd4-4a3b-90a2-b189a5d738c8	b55d55b2-f84c-423a-8291-18504e0adc41	2026-10-24	612	36.4	54.9	28.6	7.199999999999999	1	2000	60
6b3b14b7-be37-423a-9b0c-a263041d407e	e0c048f1-b24b-4612-8262-24663a9fbd45	2026-11-01	367	19.1	45.6	12.9	5.3	1	2000	60
a3848a32-867b-4ad8-bb7f-905bed6f72d7	f5233b6c-fcde-472f-80ae-66b1c7e60b0f	2026-11-03	203	7.4	23.6	9.4	3.7	1	2000	60
\.


--
-- Data for Name: predictions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.predictions (id, scan_id, food_id, confidence, portion_estimate_gram, weight_input_gram, calories, protein, carbs, fat) FROM stdin;
538c340d-edde-4e82-b72d-f529068ca3e0	7d18a364-7b4c-4d25-9047-58320efa6c8e	74891118-6318-4fe2-a4fc-a03b406a6ad9	0.95	100	\N	180	3.5	40	0.5
a8881127-b5dd-489c-8cb0-22a4fd58972a	7d18a364-7b4c-4d25-9047-58320efa6c8e	e1714fae-c4f5-4d2c-84cf-f2430c86693f	0.88	100	\N	170.5	21.8	5	7.7
96eb8ad6-7505-41e6-87dd-c1d084ee9a5b	7374b11b-f6d1-4edb-a17c-778ed2bfc00f	93ac6c1a-582a-4693-970b-dfbb1e191647	0.9680388018797781	100	\N	0	0	0	0
39c90c72-40d2-4566-8f3e-6e715bc7807f	7374b11b-f6d1-4edb-a17c-778ed2bfc00f	bed28f47-5a69-4630-b5f9-c1a0e09bde72	0.8811098117221512	100	\N	0	0	0	0
dd455b15-e0ed-4688-bcb1-00b9993169bc	7374b11b-f6d1-4edb-a17c-778ed2bfc00f	95879199-bae9-4750-a87a-9b284402e8ca	0.868320807117625	100	\N	0	0	0	0
87d73f91-e20c-4a53-aabf-c95251aa0a24	7374b11b-f6d1-4edb-a17c-778ed2bfc00f	a36d1548-b04b-453e-9373-787f752b230f	0.7806008797941969	100	\N	0	0	0	0
a7d6f83f-092d-412b-affd-11d4ba2c577b	a4262078-cdbc-47ea-8759-0dd630fdd2af	23083b4f-26ed-4b34-8a59-b4dd94d1b1e9	0.9416161581833237	100	\N	35	2.5	4.5	1.5
d2fe4fae-045a-4ab7-8ab7-98e39a22fdfa	a4262078-cdbc-47ea-8759-0dd630fdd2af	a36d1548-b04b-453e-9373-787f752b230f	0.9071484401287044	100	\N	47	0.9	11.8	0.1
b474e37a-b8c5-4930-bba1-efc54fef8858	a4262078-cdbc-47ea-8759-0dd630fdd2af	93ac6c1a-582a-4693-970b-dfbb1e191647	0.8597199623276084	100	\N	155	13	1.1	11
9efee5f2-4ccf-46d6-b39d-5ba4ba0e8ca1	a4262078-cdbc-47ea-8759-0dd630fdd2af	74891118-6318-4fe2-a4fc-a03b406a6ad9	0.8051377622639413	100	\N	130	2.7	28.2	0.3
4b581ffd-febc-4306-989c-a6c7b8d33fed	b61b6734-d134-467b-8f6b-391ec22c90ef	6fbd2918-acd9-4df0-a1ca-3a43237148f3	0.9487305266388909	100	\N	23	2.9	3.6	0.4
e4c2925c-5aee-43c0-aed3-f4507b648c32	b61b6734-d134-467b-8f6b-391ec22c90ef	982fda0b-5910-486a-95c7-67427a3e2ebf	0.9295285974427526	100	\N	180	4.5	20	9
\.


--
-- Data for Name: scan_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.scan_history (id, user_id, image_url, scanned_at, total_calories, total_protein, total_carbs, total_fat, total_fiber, status, akg_target, sensory_data, consumption_data) FROM stdin;
7d18a364-7b4c-4d25-9047-58320efa6c8e	5b7eba2d-33dd-4bf5-8698-dd45213e4764		2026-10-21 04:03:15.501	350.5	25.3	45	8.2	3.1	success	\N	{"taste": "Enak", "saltLevel": "Pas"}	{"isFinished": true, "portionSize": "Penuh (100%)"}
7374b11b-f6d1-4edb-a17c-778ed2bfc00f	b55d55b2-f84c-423a-8291-18504e0adc41		2026-10-25 03:00:34.761	612	36.4	54.9	28.6	7.199999999999999	success	\N	{"aroma": "Sedap", "taste": "Enak", "texture": "Pas", "salt_level": "Pas", "sweet_level": "Pas"}	{"is_finished": true, "portion_size": "Penuh (100%)", "leftover_amount": "Tidak ada"}
a4262078-cdbc-47ea-8759-0dd630fdd2af	e0c048f1-b24b-4612-8262-24663a9fbd45		2026-11-02 09:35:13.742	367	19.1	45.6	12.9	5.3	success	\N	{"aroma": "Sangat Sedap", "taste": "Sangat Enak", "texture": "Sangat Baik", "salt_level": "Pas", "sweet_level": "Pas"}	{"is_finished": true, "portion_size": "Penuh (100%)", "leftover_amount": "Tidak ada"}
b61b6734-d134-467b-8f6b-391ec22c90ef	f5233b6c-fcde-472f-80ae-66b1c7e60b0f		2026-11-04 02:55:41.804	203	7.4	23.6	9.4	3.7	success	\N	{"aroma": "Sedap", "taste": "Enak", "texture": "Pas", "salt_level": "Pas", "sweet_level": "Pas"}	{"is_finished": true, "portion_size": "Penuh (100%)", "leftover_amount": "Tidak ada"}
\.


--
-- Name: daily_nutrition daily_nutrition_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.daily_nutrition
    ADD CONSTRAINT daily_nutrition_pkey PRIMARY KEY (id);


--
-- Name: predictions predictions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_pkey PRIMARY KEY (id);


--
-- Name: scan_history scan_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.scan_history
    ADD CONSTRAINT scan_history_pkey PRIMARY KEY (id);


--
-- Name: daily_nutrition_user_id_date_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX daily_nutrition_user_id_date_key ON public.daily_nutrition USING btree (user_id, date);


--
-- Name: daily_nutrition daily_nutrition_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.daily_nutrition
    ADD CONSTRAINT daily_nutrition_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: predictions predictions_food_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_food_id_fkey FOREIGN KEY (food_id) REFERENCES public.foods(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: predictions predictions_scan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.predictions
    ADD CONSTRAINT predictions_scan_id_fkey FOREIGN KEY (scan_id) REFERENCES public.scan_history(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: scan_history scan_history_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.scan_history
    ADD CONSTRAINT scan_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict 6DlJlyng9z03OsDybsssZWgJbjErXMpzcGgtPWbQuy2sTubb1hCzxQw7cYkvNSA

