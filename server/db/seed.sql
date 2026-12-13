--
-- PostgreSQL database dump
--

-- Dumped from database version 15.4
-- Dumped by pg_dump version 15.4

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: genres; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.genres (id, tmdb_id, name) VALUES (1, 28, 'Action');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (2, 12, 'Adventure');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (3, 16, 'Animation');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (4, 35, 'Comedy');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (5, 80, 'Crime');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (6, 99, 'Documentary');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (7, 18, 'Drama');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (8, 10751, 'Family');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (9, 14, 'Fantasy');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (10, 36, 'History');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (11, 27, 'Horror');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (12, 10402, 'Music');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (13, 9648, 'Mystery');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (14, 10749, 'Romance');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (15, 878, 'Science Fiction');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (16, 10770, 'TV Movie');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (17, 53, 'Thriller');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (18, 10752, 'War');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (19, 37, 'Western');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (20, 10759, 'Action & Adventure');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (21, 10762, 'Kids');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (22, 10763, 'News');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (23, 10764, 'Reality');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (24, 10765, 'Sci-Fi & Fantasy');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (25, 10766, 'Soap');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (26, 10767, 'Talk');
INSERT INTO public.genres (id, tmdb_id, name) VALUES (27, 10768, 'War & Politics');


--
-- Name: genres_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.genres_id_seq', 54, true);


--
-- PostgreSQL database dump complete
--

