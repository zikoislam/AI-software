-- Seed Data for BdPostalRegistry
-- Covers all Bangladesh Divisions, Districts and primary Thanas
USE [FCommerceDB];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.BdPostalRegistry)
BEGIN
    INSERT INTO dbo.BdPostalRegistry (District, Thana, PostCode, Division, DeliveryZone) VALUES
    -- Dhaka Division (Inside Dhaka)
    (N'Dhaka', N'Dhanmondi', N'1209', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Gulshan', N'1212', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Banani', N'1213', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Uttara', N'1230', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Mirpur', N'1216', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Mohammadpur', N'1207', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Motijheel', N'1000', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Tejgaon', N'1215', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Badda', N'1212', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Khilgaon', N'1219', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Rampura', N'1219', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Jatrabari', N'1204', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Lalbagh', N'1211', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Kotwali', N'1100', N'Dhaka', N'INSIDE_DHAKA'),
    (N'Dhaka', N'Savar', N'1340', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Dhaka', N'Dhamrai', N'1350', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Dhaka', N'Keraniganj', N'1310', N'Dhaka', N'OUTSIDE_DHAKA'),
    -- Gazipur & Narayanganj
    (N'Gazipur', N'Gazipur Sadar', N'1700', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Gazipur', N'Kaliakair', N'1750', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Gazipur', N'Sreepur', N'1740', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Narayanganj', N'Narayanganj Sadar', N'1400', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Narayanganj', N'Sonargaon', N'1440', N'Dhaka', N'OUTSIDE_DHAKA'),
    (N'Narayanganj', N'Rupganj', N'1460', N'Dhaka', N'OUTSIDE_DHAKA'),
    -- Chattogram Division
    (N'Chattogram', N'Kotwali', N'4000', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Chattogram', N'Panchlaish', N'4203', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Chattogram', N'Halishahar', N'4216', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Chattogram', N'Agrabad', N'4100', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Chattogram', N'Hathazari', N'4330', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Cox''s Bazar', N'Cox''s Bazar Sadar', N'4700', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Cox''s Bazar', N'Teknaf', N'4760', N'Chattogram', N'OUTSIDE_DHAKA'),
    (N'Cumilla', N'Cumilla Sadar', N'3500', N'Chattogram', N'OUTSIDE_DHAKA'),
    -- Sylhet Division
    (N'Sylhet', N'Sylhet Sadar', N'3100', N'Sylhet', N'OUTSIDE_DHAKA'),
    (N'Sylhet', N'Beanibazar', N'3170', N'Sylhet', N'OUTSIDE_DHAKA'),
    (N'Moulvibazar', N'Sreemangal', N'3210', N'Sylhet', N'OUTSIDE_DHAKA'),
    -- Rajshahi Division
    (N'Rajshahi', N'Boalia', N'6000', N'Rajshahi', N'OUTSIDE_DHAKA'),
    (N'Rajshahi', N'Motihar', N'6204', N'Rajshahi', N'OUTSIDE_DHAKA'),
    (N'Bogura', N'Bogura Sadar', N'5800', N'Rajshahi', N'OUTSIDE_DHAKA'),
    -- Khulna Division
    (N'Khulna', N'Khulna Sadar', N'9100', N'Khulna', N'OUTSIDE_DHAKA'),
    (N'Khulna', N'Sonadanga', N'9000', N'Khulna', N'OUTSIDE_DHAKA'),
    (N'Jashore', N'Jashore Sadar', N'7400', N'Khulna', N'OUTSIDE_DHAKA'),
    -- Barishal Division
    (N'Barishal', N'Barishal Sadar', N'8200', N'Barishal', N'OUTSIDE_DHAKA'),
    -- Rangpur Division
    (N'Rangpur', N'Rangpur Sadar', N'5400', N'Rangpur', N'OUTSIDE_DHAKA'),
    -- Mymensingh Division
    (N'Mymensingh', N'Mymensingh Sadar', N'2200', N'Mymensingh', N'OUTSIDE_DHAKA');
END
GO

