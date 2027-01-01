--
-- PostgreSQL database dump
--

\restrict lnxBHRKMZcvHgQqyJr2H0jchSr64M9ujn5jc8tmjQVdStgH9HwFc8dc73zD8a0S

-- Dumped from database version 18.4
-- Dumped by pg_dump version 18.4

-- Started on 2027-01-01 14:41:52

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
-- TOC entry 253 (class 1255 OID 141909)
-- Name: create_comment(integer, integer, integer, text); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.create_comment(IN p_review_id integer, IN p_member_id integer, IN p_parent_comment_id integer, IN p_comment_text text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_review_author_id INTEGER;
    v_parent_review_id INTEGER;
BEGIN
    IF p_comment_text IS NULL OR TRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment text cannot be empty.';
    END IF;

    SELECT member_id INTO v_review_author_id
    FROM public.review
    WHERE id = p_review_id;

    IF v_review_author_id IS NULL THEN
        RAISE EXCEPTION 'Review not found.';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = v_review_author_id THEN
            RAISE EXCEPTION 'You cannot post a top-level comment on your own review. You may only reply to other members'' comments.';
        END IF;
    ELSE
        SELECT review_id INTO v_parent_review_id
        FROM public.comment
        WHERE id = p_parent_comment_id;

        IF v_parent_review_id IS NULL THEN
            RAISE EXCEPTION 'Parent comment not found.';
        END IF;

        IF v_parent_review_id <> p_review_id THEN
            RAISE EXCEPTION 'Parent comment does not belong to this review.';
        END IF;
    END IF;

    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text, created_at)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, TRIM(p_comment_text), CURRENT_TIMESTAMP);
END;
$$;


ALTER PROCEDURE public.create_comment(IN p_review_id integer, IN p_member_id integer, IN p_parent_comment_id integer, IN p_comment_text text) OWNER TO postgres;

--
-- TOC entry 248 (class 1255 OID 133574)
-- Name: create_review(integer, integer, integer, text); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.create_review(IN p_member_id integer, IN p_product_id integer, IN p_rating integer, IN p_review_text text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_has_purchased BOOLEAN;
    v_already_reviewed BOOLEAN;
BEGIN
    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) INTO v_has_purchased;

    IF NOT v_has_purchased THEN
        RAISE EXCEPTION 'You can only review products from completed orders.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.review
        WHERE member_id = p_member_id
          AND product_id = p_product_id
    ) INTO v_already_reviewed;

    IF v_already_reviewed THEN
        RAISE EXCEPTION 'You have already reviewed this product. Please update your existing review instead.';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text, last_updated)
    VALUES (p_member_id, p_product_id, p_rating, TRIM(p_review_text), CURRENT_TIMESTAMP);
END;
$$;


ALTER PROCEDURE public.create_review(IN p_member_id integer, IN p_product_id integer, IN p_rating integer, IN p_review_text text) OWNER TO postgres;

--
-- TOC entry 235 (class 1255 OID 141911)
-- Name: delete_comment(integer, integer); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.delete_comment(IN p_comment_id integer, IN p_member_id integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM public.comment
    WHERE id = p_comment_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment not found or unauthorized.';
    END IF;
END;
$$;


ALTER PROCEDURE public.delete_comment(IN p_comment_id integer, IN p_member_id integer) OWNER TO postgres;

--
-- TOC entry 250 (class 1255 OID 133576)
-- Name: delete_review(integer, integer); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.delete_review(IN p_review_id integer, IN p_member_id integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM public.review
    WHERE id = p_review_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found or unauthorized.';
    END IF;
END;
$$;


ALTER PROCEDURE public.delete_review(IN p_review_id integer, IN p_member_id integer) OWNER TO postgres;

--
-- TOC entry 254 (class 1255 OID 141937)
-- Name: get_comments(integer, integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_comments(p_review_id integer, p_member_id integer DEFAULT NULL::integer) RETURNS TABLE(comment_id integer, review_id integer, member_id integer, username character varying, parent_comment_id integer, comment_text text, created_at timestamp without time zone, likes_count bigint, dislikes_count bigint, user_reaction smallint)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_review_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.review r WHERE r.id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review not found.';
    END IF;

    RETURN QUERY
    SELECT
        c.id,
        c.review_id,
        c.member_id,
        m.username::VARCHAR(50),
        c.parent_comment_id,
        c.comment_text::TEXT,
        c.created_at::TIMESTAMP WITHOUT TIME ZONE,
        COUNT(*) FILTER (WHERE cr.reaction = 1),
        COUNT(*) FILTER (WHERE cr.reaction = -1),
        MAX(cr.reaction) FILTER (WHERE cr.member_id = p_member_id)
    FROM public.comment c
    JOIN public.member m ON m.id = c.member_id
    LEFT JOIN public.comment_reaction cr ON cr.comment_id = c.id
    WHERE c.review_id = p_review_id
    GROUP BY
        c.id, c.review_id, c.member_id, m.username,
        c.parent_comment_id, c.comment_text, c.created_at
    ORDER BY c.created_at, c.id;
END;
$$;


ALTER FUNCTION public.get_comments(p_review_id integer, p_member_id integer) OWNER TO postgres;

--
-- TOC entry 236 (class 1255 OID 141940)
-- Name: get_product_purchase_flags(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_product_purchase_flags(p_member_id integer) RETURNS TABLE(product_id integer, purchased_by_me boolean)
    LANGUAGE sql STABLE
    AS $$
  SELECT
    p.id,
    EXISTS (
      SELECT 1
      FROM public.sale_order AS so
      JOIN public.sale_order_item AS soi ON soi.sale_order_id = so.id
      WHERE so.member_id = p_member_id
        AND so.status = 'COMPLETED'
        AND soi.product_id = p.id
    )
  FROM public.product AS p;
$$;


ALTER FUNCTION public.get_product_purchase_flags(p_member_id integer) OWNER TO postgres;

--
-- TOC entry 252 (class 1255 OID 141908)
-- Name: get_product_reviews(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_product_reviews(p_product_id integer) RETURNS TABLE(review_id integer, member_id integer, username character varying, rating integer, review_text text, last_updated timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT r.id,
           r.member_id,
           m.username,
           r.rating,
           r.review_text,
           r.last_updated
    FROM public.review r
    JOIN public.member m ON r.member_id = m.id
    WHERE r.product_id = p_product_id
    ORDER BY r.last_updated DESC;
END;
$$;


ALTER FUNCTION public.get_product_reviews(p_product_id integer) OWNER TO postgres;

--
-- TOC entry 251 (class 1255 OID 133577)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(review_id integer, product_id integer, product_name character varying, rating integer, review_text text, last_updated timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT r.id,
           r.product_id,
           p.name,
           r.rating,
           r.review_text,
           r.last_updated
    FROM public.review r
    JOIN public.product p ON r.product_id = p.id
    WHERE r.member_id = p_member_id
    ORDER BY r.last_updated DESC;
END;
$$;


ALTER FUNCTION public.get_reviews(p_member_id integer) OWNER TO postgres;

--
-- TOC entry 256 (class 1255 OID 141939)
-- Name: get_sale_order_summary(date, date, text, text, text, text); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.get_sale_order_summary(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_category text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_sort text DEFAULT 'date_desc'::text) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
WITH filtered AS (
    SELECT
        i.id AS item_id,
        o.id AS order_id,
        o.order_datetime AS order_date,
        m.id AS member_id,
        m.username AS customer_name,
        m.gender::text AS gender,
        p.id AS product_id,
        p.name AS product_name,
        p.product_type AS category,
        i.quantity,
        p.unit_price,
        i.quantity * p.unit_price AS total_amount,
        o.status
    FROM public.sale_order AS o
    JOIN public.sale_order_item AS i ON i.sale_order_id = o.id
    JOIN public.member AS m ON m.id = o.member_id
    JOIN public.product AS p ON p.id = i.product_id
    WHERE (p_start_date IS NULL OR o.order_datetime >= p_start_date)
      AND (p_end_date IS NULL OR o.order_datetime < p_end_date + 1)
      AND (NULLIF(btrim(p_category), '') IS NULL
           OR lower(p.product_type) = lower(btrim(p_category)))
      AND (NULLIF(btrim(p_gender), '') IS NULL
           OR lower(m.gender::text) = lower(btrim(p_gender)))
      AND (NULLIF(btrim(p_status), '') IS NULL
           OR upper(o.status) = upper(btrim(p_status)))
),
completed_orders AS (
    SELECT order_id, SUM(total_amount) AS order_value
    FROM filtered
    WHERE status = 'COMPLETED'
    GROUP BY order_id
),
products AS (
    SELECT
        product_id,
        product_name,
        category,
        SUM(quantity) AS units_sold
    FROM filtered
    WHERE status = 'COMPLETED'
    GROUP BY product_id, product_name, category
)
SELECT jsonb_build_object(
    'rows', COALESCE((
        SELECT jsonb_agg(
            to_jsonb(f) - 'item_id' - 'member_id' - 'product_id'
            ORDER BY
                CASE WHEN p_sort = 'date_asc'
                    THEN f.order_date END ASC,
                CASE WHEN p_sort = 'amount_desc'
                    THEN f.total_amount END DESC NULLS LAST,
                CASE WHEN p_sort = 'amount_asc'
                    THEN f.total_amount END ASC NULLS LAST,
                f.order_date DESC,
                f.order_id DESC,
                f.item_id DESC
        )
        FROM filtered AS f
    ), '[]'::jsonb),
    'stats', jsonb_build_object(
        'totalOrders', (SELECT COUNT(DISTINCT order_id) FROM filtered),
        'totalCustomers', (SELECT COUNT(DISTINCT member_id) FROM filtered),
        'totalRevenue', (SELECT COALESCE(SUM(order_value), 0) FROM completed_orders),
        'avgOrderValue', (SELECT ROUND(AVG(order_value), 2) FROM completed_orders)
    ),
    'productSummary', COALESCE((
        SELECT jsonb_agg(to_jsonb(g) ORDER BY g.units_sold DESC, g.product_id)
        FROM products AS g
    ), '[]'::jsonb)
);
$$;


ALTER FUNCTION public.get_sale_order_summary(p_start_date date, p_end_date date, p_category text, p_gender text, p_status text, p_sort text) OWNER TO postgres;

--
-- TOC entry 255 (class 1255 OID 141938)
-- Name: react_comment(integer, integer, smallint); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.react_comment(IN p_comment_id integer, IN p_member_id integer, IN p_reaction smallint)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_existing SMALLINT;
BEGIN
    IF p_reaction IS NULL OR p_reaction NOT IN (-1, 0, 1) THEN
        RAISE EXCEPTION 'Reaction must be 1 (like), -1 (dislike), or 0 (clear).';
    END IF;

    IF p_member_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.member m WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member not found.';
    END IF;

    PERFORM 1
    FROM public.comment c
    WHERE c.id = p_comment_id
    FOR NO KEY UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Comment not found.';
    END IF;

    SELECT cr.reaction
    INTO v_existing
    FROM public.comment_reaction cr
    WHERE cr.comment_id = p_comment_id
      AND cr.member_id = p_member_id;

    IF p_reaction = 0 OR v_existing = p_reaction THEN
        DELETE FROM public.comment_reaction cr
        WHERE cr.comment_id = p_comment_id
          AND cr.member_id = p_member_id;
    ELSE
        INSERT INTO public.comment_reaction AS cr
            (comment_id, member_id, reaction, updated_at)
        VALUES
            (p_comment_id, p_member_id, p_reaction, CURRENT_TIMESTAMP)
        ON CONFLICT (comment_id, member_id)
        DO UPDATE SET
            reaction = EXCLUDED.reaction,
            updated_at = CURRENT_TIMESTAMP;
    END IF;
END;
$$;


ALTER PROCEDURE public.react_comment(IN p_comment_id integer, IN p_member_id integer, IN p_reaction smallint) OWNER TO postgres;

--
-- TOC entry 249 (class 1255 OID 133575)
-- Name: update_review(integer, integer, integer, text); Type: PROCEDURE; Schema: public; Owner: postgres
--

CREATE PROCEDURE public.update_review(IN p_review_id integer, IN p_member_id integer, IN p_rating integer, IN p_review_text text)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR TRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    UPDATE public.review
    SET rating = p_rating,
        review_text = TRIM(p_review_text),
        last_updated = CURRENT_TIMESTAMP
    WHERE id = p_review_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found or unauthorized.';
    END IF;
END;
$$;


ALTER PROCEDURE public.update_review(IN p_review_id integer, IN p_member_id integer, IN p_rating integer, IN p_review_text text) OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 232 (class 1259 OID 133546)
-- Name: comment; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.comment (
    id integer NOT NULL,
    review_id integer NOT NULL,
    member_id integer NOT NULL,
    parent_comment_id integer,
    comment_text text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.comment OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 133545)
-- Name: comment_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.comment_id_seq OWNER TO postgres;

--
-- TOC entry 5102 (class 0 OID 0)
-- Dependencies: 231
-- Name: comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.comment_id_seq OWNED BY public.comment.id;


--
-- TOC entry 234 (class 1259 OID 141913)
-- Name: comment_reaction; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.comment_reaction (
    id integer NOT NULL,
    comment_id integer NOT NULL,
    member_id integer NOT NULL,
    reaction smallint NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT comment_reaction_reaction_check CHECK ((reaction = ANY (ARRAY[1, '-1'::integer])))
);


ALTER TABLE public.comment_reaction OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 141912)
-- Name: comment_reaction_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.comment_reaction_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.comment_reaction_id_seq OWNER TO postgres;

--
-- TOC entry 5103 (class 0 OID 0)
-- Dependencies: 233
-- Name: comment_reaction_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.comment_reaction_id_seq OWNED BY public.comment_reaction.id;


--
-- TOC entry 219 (class 1259 OID 133022)
-- Name: member; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


ALTER TABLE public.member OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 133032)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.member_id_seq OWNER TO postgres;

--
-- TOC entry 5104 (class 0 OID 0)
-- Dependencies: 220
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 221 (class 1259 OID 133033)
-- Name: member_role; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


ALTER TABLE public.member_role OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 133037)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.member_role_id_seq OWNER TO postgres;

--
-- TOC entry 5105 (class 0 OID 0)
-- Dependencies: 222
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 223 (class 1259 OID 133038)
-- Name: product; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


ALTER TABLE public.product OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 133048)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.product_id_seq OWNER TO postgres;

--
-- TOC entry 5106 (class 0 OID 0)
-- Dependencies: 224
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 230 (class 1259 OID 133520)
-- Name: review; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.review (
    id integer NOT NULL,
    member_id integer NOT NULL,
    product_id integer NOT NULL,
    rating integer NOT NULL,
    review_text text NOT NULL,
    last_updated timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


ALTER TABLE public.review OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 133519)
-- Name: review_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.review_id_seq OWNER TO postgres;

--
-- TOC entry 5107 (class 0 OID 0)
-- Dependencies: 229
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 225 (class 1259 OID 133049)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


ALTER TABLE public.sale_order OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 133054)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sale_order_id_seq OWNER TO postgres;

--
-- TOC entry 5108 (class 0 OID 0)
-- Dependencies: 226
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 227 (class 1259 OID 133055)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


ALTER TABLE public.sale_order_item OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 133064)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sale_order_item_id_seq OWNER TO postgres;

--
-- TOC entry 5109 (class 0 OID 0)
-- Dependencies: 228
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4911 (class 2604 OID 133549)
-- Name: comment id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment ALTER COLUMN id SET DEFAULT nextval('public.comment_id_seq'::regclass);


--
-- TOC entry 4913 (class 2604 OID 141916)
-- Name: comment_reaction id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment_reaction ALTER COLUMN id SET DEFAULT nextval('public.comment_reaction_id_seq'::regclass);


--
-- TOC entry 4902 (class 2604 OID 133065)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4903 (class 2604 OID 133066)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4904 (class 2604 OID 133067)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4909 (class 2604 OID 133523)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 4907 (class 2604 OID 133068)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4908 (class 2604 OID 133069)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4934 (class 2606 OID 133558)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (id);


--
-- TOC entry 4936 (class 2606 OID 141926)
-- Name: comment_reaction comment_reaction_comment_id_member_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment_reaction
    ADD CONSTRAINT comment_reaction_comment_id_member_id_key UNIQUE (comment_id, member_id);


--
-- TOC entry 4938 (class 2606 OID 141924)
-- Name: comment_reaction comment_reaction_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment_reaction
    ADD CONSTRAINT comment_reaction_pkey PRIMARY KEY (id);


--
-- TOC entry 4918 (class 2606 OID 133071)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4920 (class 2606 OID 133073)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4924 (class 2606 OID 133075)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4922 (class 2606 OID 133077)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4926 (class 2606 OID 133079)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4932 (class 2606 OID 133534)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 4930 (class 2606 OID 133081)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4928 (class 2606 OID 133083)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4945 (class 2606 OID 133564)
-- Name: comment comment_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4946 (class 2606 OID 133569)
-- Name: comment comment_parent_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_parent_comment_id_fkey FOREIGN KEY (parent_comment_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 4948 (class 2606 OID 141927)
-- Name: comment_reaction comment_reaction_comment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment_reaction
    ADD CONSTRAINT comment_reaction_comment_id_fkey FOREIGN KEY (comment_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 4949 (class 2606 OID 141932)
-- Name: comment_reaction comment_reaction_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment_reaction
    ADD CONSTRAINT comment_reaction_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 4947 (class 2606 OID 133559)
-- Name: comment comment_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 4939 (class 2606 OID 133084)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4941 (class 2606 OID 133089)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4942 (class 2606 OID 133094)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4940 (class 2606 OID 133099)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4943 (class 2606 OID 133535)
-- Name: review review_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4944 (class 2606 OID 133540)
-- Name: review review_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id);


-- Completed on 2027-01-01 14:41:53

--
-- PostgreSQL database dump complete
--

\unrestrict lnxBHRKMZcvHgQqyJr2H0jchSr64M9ujn5jc8tmjQVdStgH9HwFc8dc73zD8a0S

