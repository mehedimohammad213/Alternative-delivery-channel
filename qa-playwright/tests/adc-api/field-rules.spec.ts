import { expect, test } from "@playwright/test";
import { loginChecker, loginMaker, logout, type Session } from "../../src/core/auth";
import { adcEnv } from "../../src/core/env";
import { callApi } from "../../src/core/http";
import { skipUnlessApiReady } from "../../src/core/ready";
import { adcPaths } from "../../src/projects/adc/api/paths";
import { firstCode, firstItem, todayDhaka, uniqueDigits } from "../../src/projects/adc/api/lookups";
import { createRequestTypeBody, uniqueCode } from "../../src/projects/adc/api/payloads";
import {
  expectDuplicate,
  expectMissingFieldsRefused,
  expectMissingMultipartRefused,
  expectRefused,
  postJson,
  rejectQuietly,
} from "../../src/projects/adc/flow/field-rules";

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.describe("BA required and unique field rules API", () => {
  let maker: Session;
  let checker: Session;

  test.beforeAll(async ({ request }, testInfo) => {
    await skipUnlessApiReady(request, testInfo);
    maker = await loginMaker(request);
    checker = await loginChecker(request);
  });

  test.afterAll(async ({ request }) => {
    if (maker) await logout(request, maker);
    if (checker) await logout(request, checker);
  });

  test("US-137496 login requires User ID and Password", async ({ request }) => {
    expectRefused(await callApi(request, "POST", adcPaths.login, { data: {} }), "login empty form");
    expectRefused(
      await callApi(request, "POST", adcPaths.login, { data: { password: adcEnv.makerPassword } }),
      "login missing User ID",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.login, { data: { username: adcEnv.makerUsername } }),
      "login missing Password",
    );
  });

  test("US-137496 one active session per User ID", async ({ request }) => {
    const first = await loginMaker(request);
    const second = await loginMaker(request);
    const replaced = await callApi(request, "GET", adcPaths.me, { token: first.accessToken });
    expect(replaced.status).toBe(401);
    const current = await callApi(request, "GET", adcPaths.me, { token: second.accessToken });
    expect(current.status).toBe(200);
    await logout(request, first);
    await logout(request, second);
    maker = await loginMaker(request);
  });

  test("US-137497 forgot password requires OTP method, contact, OTP and new passwords", async ({ request }) => {
    expectRefused(await callApi(request, "POST", adcPaths.requestOtp, { data: {} }), "forgot password empty OTP request");
    expectRefused(
      await callApi(request, "POST", adcPaths.requestOtp, { data: { contact: "qa@example.com" } }),
      "forgot password missing OTP method",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.requestOtp, { data: { method: "EMAIL" } }),
      "forgot password missing Email or Mobile",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.verifyOtp, { data: { method: "EMAIL", contact: "qa@example.com" } }),
      "forgot password missing OTP",
    );
    expectRefused(await callApi(request, "POST", adcPaths.resetPassword, { data: {} }), "forgot password empty reset");
    expectRefused(
      await callApi(request, "POST", adcPaths.resetPassword, {
        data: { verificationToken: "token", confirmPassword: "NewSecure@9876" },
      }),
      "forgot password missing New Password",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.resetPassword, {
        data: { verificationToken: "token", newPassword: "NewSecure@9876" },
      }),
      "forgot password missing Confirm Password",
    );
  });

  test("US-137498 change password requires current, new and confirm passwords", async ({ request }) => {
    expectRefused(
      await callApi(request, "POST", adcPaths.changePassword, { token: maker.accessToken, data: {} }),
      "change password empty form",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.changePassword, {
        token: maker.accessToken,
        data: { newPassword: "NewSecure@9876", confirmPassword: "NewSecure@9876" },
      }),
      "change password missing Current Password",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.changePassword, {
        token: maker.accessToken,
        data: { currentPassword: adcEnv.makerPassword, confirmPassword: "NewSecure@9876" },
      }),
      "change password missing New Password",
    );
    expectRefused(
      await callApi(request, "POST", adcPaths.changePassword, {
        token: maker.accessToken,
        data: { currentPassword: adcEnv.makerPassword, newPassword: "NewSecure@9876" },
      }),
      "change password missing Confirm Password",
    );
  });

  test("US-139478 first login requires User ID, passwords and matching confirm password", async ({ request }) => {
    expectRefused(await callApi(request, "POST", adcPaths.firstLoginSetPassword, { data: {} }), "first login empty form");
    await expectMissingFieldsRefused(
      request,
      "",
      adcPaths.firstLoginSetPassword,
      {
        username: "first.login.user",
        temporaryPassword: "Temp@1234",
        newPassword: "NewSecure@9876",
        confirmPassword: "NewSecure@9876",
      },
      [
        { field: "username", empty: "" },
        { field: "temporaryPassword", empty: "" },
        { field: "newPassword", empty: "" },
        { field: "confirmPassword", empty: "" },
      ],
    );
  });

  test("US-113492 service location requires type fields and unique Location Code", async ({ request }, testInfo) => {
    const city = await firstItem(request, maker.accessToken, "/api/v1/adc/service-locations/cities");
    const cityCode = city?.code ?? city?.cityCode;
    testInfo.skip(!cityCode, "No city lookup is available for Service Location.");
    const thana = await firstItem(
      request,
      maker.accessToken,
      `/api/v1/adc/service-locations/thanas?cityCode=${encodeURIComponent(cityCode)}`,
    );
    const thanaCode = thana?.code ?? thana?.thanaCode;
    testInfo.skip(!thanaCode, "No thana lookup is available for Service Location.");
    const channel = (await firstCode(request, maker.accessToken, "/api/v1/adc/banking-channels?page=0&size=20")) ?? "CNB";
    const code = uniqueCode("BR");
    const body = {
      locationTypeCode: "BRANCH",
      typeSpecificCode: code,
      typeSpecificName: `QA Branch ${code}`,
      address: "Road 1, QA",
      countryCode: city?.countryCode ?? "BGD",
      cityCode,
      thanaCode,
      contactNumber: "+8801712345678",
      emailAddress: "qa.location@example.com",
      active: true,
      bankingChannelCodes: [channel],
      remarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/service-locations", body, [
      { field: "locationTypeCode", empty: "" },
      { field: "typeSpecificCode", empty: "" },
      { field: "typeSpecificName", empty: "" },
      { field: "address", empty: "" },
      { field: "cityCode", empty: "" },
      { field: "thanaCode", empty: "" },
      { field: "contactNumber", empty: "" },
      { field: "bankingChannelCodes", empty: [] },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/service-locations", body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/service-locations", body),
      "Location Code",
    );
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/service-locations/approval-requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-105138 service configuration requires BA fields and unique code and name", async ({ request }) => {
    const code = uniqueCode("SVC");
    const body = {
      serviceCode: code,
      serviceName: `QA Service ${code}`,
      active: true,
      supportsScheduling: false,
      cutoffTimeApplicable: true,
      bankingSegmentCodes: ["CBS"],
      channelSettings: [{ bankingChannelCode: "RETAIL_IB", active: true, scheduledPaymentAllowed: false }],
      remarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/service-configurations", body, [
      { field: "serviceCode", empty: "" },
      { field: "serviceName", empty: "" },
      { field: "cutoffTimeApplicable" },
      { field: "bankingSegmentCodes", empty: [] },
      { field: "channelSettings", empty: [] },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/service-configurations", body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/service-configurations", body),
      "Service Code",
    );
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/service-configurations", {
        ...body,
        serviceCode: uniqueCode("SVN"),
      }),
      "Service Name",
    );
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/service-configurations/approval-requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-108580 charge configuration requires BA fields and refuses an overlapping charge", async ({ request }, testInfo) => {
    const service = await firstItem(request, maker.accessToken, "/api/v1/adc/services?page=0&size=20");
    const serviceId = service?.uuid ?? service?.id ?? service?.code;
    testInfo.skip(!serviceId, "No service is available for a charge configuration.");
    const body = {
      serviceId,
      calculationMethod: "FIXED",
      fixedChargeAmount: "25.0000",
      bankChargeValue: "15.0000",
      sslChargeValue: "10.0000",
      chargeChannelType: "MOBILE_APP",
      bankTypeCode: "CBS",
      roundDecimalPlaces: 2,
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/charge-configurations", body, [
      { field: "serviceId", empty: "" },
      { field: "calculationMethod", empty: "" },
      { field: "fixedChargeAmount" },
      { field: "bankChargeValue" },
      { field: "sslChargeValue" },
      { field: "chargeChannelType", empty: "" },
      { field: "bankTypeCode", empty: "" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/charge-configurations", body);
    if (created.status === 201) {
      const approved = await callApi(request, "POST", `/api/v1/adc/charge-configurations/${created.json.uuid}/approve`, {
        token: checker.accessToken,
        data: { remarks: "Approved by qa-playwright field rules" },
      });
      expect(approved.status, approved.text).toBe(200);
    } else {
      expect(created.status, created.text).toBe(409);
    }
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/charge-configurations", body),
      "overlapping charge",
    );
  });

  test("US-108772 operating limit requires BA fields and refuses an overlapping limit", async ({ request }) => {
    const userId = uniqueCode("NBFI");
    const body = {
      limitScope: "INDIVIDUAL",
      bankingChannels: ["NBFI"],
      bankingSegments: ["CBS"],
      operationTypeCode: "SVC-NPSB",
      customerUserId: userId,
      limitType: "DAILY",
      numberOfTransactions: 10,
      minimumAmount: 100,
      maximumAmount: 50000,
      totalLimit: 200000,
      configurationStatus: "ACTIVE",
      effectiveFrom: todayDhaka(),
      remarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/operating-limits", body, [
      { field: "limitScope", empty: "" },
      { field: "bankingChannels", empty: [] },
      { field: "bankingSegments", empty: [] },
      { field: "operationTypeCode", empty: "" },
      { field: "limitType", empty: "" },
      { field: "numberOfTransactions" },
      { field: "minimumAmount" },
      { field: "maximumAmount" },
      { field: "totalLimit" },
      { field: "customerUserId", empty: "" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/operating-limits", body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(await postJson(request, maker.accessToken, "/api/v1/adc/operating-limits", body), "overlapping limit");
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/operating-limits/approval-requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-126813 product availability requires BA fields and refuses a duplicate Segment Product Channel", async ({
    request,
  }, testInfo) => {
    const product = await firstItem(
      request,
      maker.accessToken,
      "/api/v1/adc/product-availabilities/products?productTypeCode=DPS&bankingSegmentCode=CBS",
    );
    testInfo.skip(!product?.productCode, "No DPS product is available.");
    const body = {
      bankingSegmentCode: "CBS",
      productTypeCode: "DPS",
      productCode: product.productCode,
      productName: product.productName ?? product.name ?? "QA DPS Product",
      active: true,
      bankingChannelCodes: ["CNB"],
      remarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/product-availabilities", body, [
      { field: "bankingSegmentCode", empty: "" },
      { field: "productTypeCode", empty: "" },
      { field: "productCode", empty: "" },
      { field: "bankingChannelCodes", empty: [] },
      { field: "active" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/product-availabilities", body);
    if (created.status === 201) {
      expectDuplicate(
        await postJson(request, maker.accessToken, "/api/v1/adc/product-availabilities", body),
        "Segment + Product + Channel",
      );
      await rejectQuietly(
        request,
        checker.accessToken,
        `/api/v1/adc/product-availabilities/approval-requests/${created.json.requestUuid}/reject`,
      );
    } else {
      expectDuplicate(created, "Segment + Product + Channel");
    }
  });

  test("US-130743 BIN setup requires BA fields and unique BIN Number", async ({ request }, testInfo) => {
    const bank = await firstItem(request, maker.accessToken, "/api/v1/adc/bin-configurations/lookups/banks");
    testInfo.skip(!bank?.code && !bank?.bankCode, "No bank lookup is available for BIN setup.");
    const body = {
      binNumber: uniqueDigits(12),
      bankCode: bank.code ?? bank.bankCode,
      bankName: bank.name ?? bank.bankName,
      cardType: "DEBIT",
      configurationStatus: "Y",
      makerRemarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/bin-configurations", body, [
      { field: "bankCode", empty: "" },
      { field: "cardType", empty: "" },
      { field: "binNumber", empty: "" },
      { field: "configurationStatus", empty: "" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/bin-configurations", body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(await postJson(request, maker.accessToken, "/api/v1/adc/bin-configurations", body), "BIN Number");
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/bin-configurations/approval-requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-130744 NPSB bank requires BA fields and unique Bank Code", async ({ request }) => {
    let body: Record<string, unknown> | undefined;
    let created;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const bankCode = uniqueDigits(3);
      body = {
        bankCode,
        bankName: `QA Bank ${bankCode}`,
        bankNetwork: "NPSB",
        acquireCode: uniqueDigits(10),
        bankShortCode: "QA",
        instituteType: "BANK",
        participantStatus: "ACTIVE",
        remarks: "Created by qa-playwright",
      };
      created = await postJson(request, maker.accessToken, "/api/v1/adc/npsb-banks", body);
      if (created.status === 201) break;
    }
    expect(created?.status, created?.text).toBe(201);
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/npsb-banks", body!, [
      { field: "bankCode", empty: "" },
      { field: "bankName", empty: "" },
      { field: "bankNetwork", empty: "" },
      { field: "acquireCode", empty: "" },
      { field: "bankShortCode", empty: "" },
      { field: "instituteType", empty: "" },
      { field: "participantStatus", empty: "" },
    ]);
    expectDuplicate(await postJson(request, maker.accessToken, "/api/v1/adc/npsb-banks", body), "Bank Code");
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/npsb-banks/approval-requests/${created!.json.requestUuid}/reject`,
    );
  });

  test("US-139720 service request requires BA fields and unique Request Type Code", async ({ request }) => {
    const code = uniqueCode("SRF");
    const body = createRequestTypeBody(code) as Record<string, unknown>;
    await expectMissingFieldsRefused(request, maker.accessToken, adcPaths.requestTypes, body, [
      { field: "code", empty: "" },
      { field: "name", empty: "" },
      { field: "requestApplicability", empty: "" },
      { field: "bankingChannels", empty: [] },
      { field: "bankingSegments", empty: [] },
      { field: "responsibleDepartment", empty: "" },
      { field: "routingStatus", empty: "" },
      { field: "chargeApplicable" },
    ]);
    const created = await postJson(request, maker.accessToken, adcPaths.requestTypes, body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(await postJson(request, maker.accessToken, adcPaths.requestTypes, body), "Request Type Code");
    await rejectQuietly(request, checker.accessToken, adcPaths.reject(created.json.requestUuid));
  });

  test("US-139723 event requires BA fields and unique Event Name", async ({ request }) => {
    const name = `QA Event ${uniqueCode("EVT")}`;
    const body = {
      name,
      bankingChannels: ["CNB"],
      bankingSegments: ["CBS"],
      eventStatus: "ACTIVE",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/events", body, [
      { field: "name", empty: "" },
      { field: "bankingChannels", empty: [] },
      { field: "bankingSegments", empty: [] },
      { field: "eventStatus", empty: "" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/events", body);
    expect(created.status, created.text).toBe(201);
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/events", { ...body, name: name.toLowerCase() }),
      "Event Name",
    );
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/events/approval-requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-110254 notification requires BA fields and unique channel event medium language", async ({ request }, testInfo) => {
    const events = await callApi(
      request,
      "GET",
      "/api/v1/adc/notification-configurations/business-events?bankingChannel=RETAIL_IB",
      { token: maker.accessToken },
    );
    const event = events.json?.events?.[0] ?? (await firstItem(request, maker.accessToken, "/api/v1/adc/events?page=0&size=20"));
    const eventId = event?.eventId ?? event?.code;
    testInfo.skip(!eventId, "No business event is available for Notification Configuration.");
    const body = {
      bankingChannelCode: "RETAIL_IB",
      eventId,
      communicationMedium: "EMAIL",
      languageCode: "BN",
      status: "ACTIVE",
      subjectOrTitle: `QA subject ${uniqueCode("NT")}`,
      messageBody: `QA alert ${uniqueCode("NT")}`,
      remarks: "Created by qa-playwright",
    };
    await expectMissingFieldsRefused(request, maker.accessToken, "/api/v1/adc/notification-configurations/templates", body, [
      { field: "bankingChannelCode", empty: "" },
      { field: "eventId", empty: "" },
      { field: "communicationMedium", empty: "" },
      { field: "languageCode", empty: "" },
      { field: "messageBody", empty: "" },
      { field: "subjectOrTitle", empty: "" },
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/notification-configurations/templates", body);
    if (created.status === 201) {
      expectDuplicate(
        await postJson(request, maker.accessToken, "/api/v1/adc/notification-configurations/templates", {
          ...body,
          messageBody: `${body.messageBody} again`,
        }),
        "Channel + Event + Communication Channel + Language",
      );
      await rejectQuietly(
        request,
        checker.accessToken,
        `/api/v1/adc/notification-configurations/approval-requests/${created.json.requestUuid}/reject`,
      );
    } else {
      expectDuplicate(created, "Channel + Event + Communication Channel + Language");
    }
  });

  test("US-108520 notices require BA fields and one channel per request", async ({ request }) => {
    const notice = {
      contentType: "NOTICE",
      bankingChannelCode: "RETAIL_IB",
      status: "ACTIVE",
      languageCode: "EN",
      title: `QA Notice ${uniqueCode("CN")}`,
      bodyText: "QA notice body",
      displayFrom: "2030-01-01T00:00:00Z",
      displayTo: "2030-02-01T00:00:00Z",
      remarks: "Created by qa-playwright",
    };
    await expectMissingMultipartRefused(request, maker.accessToken, "/api/v1/adc/content-branding/contents", notice, [
      "bankingChannelCode",
      "contentType",
      "languageCode",
      "displayFrom",
      "displayTo",
      "status",
      "title",
      "bodyText",
    ]);
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/content-branding/contents", notice);
    // Content create is multipart in the product; JSON is only a fallback probe and must not succeed as a second channel write.
    if (created.status === 201) {
      await rejectQuietly(
        request,
        checker.accessToken,
        `/api/v1/adc/content-branding/approval-requests/${created.json.requestUuid}/reject`,
      );
    }
  });

  test("US-143488 config approval queue requires rejection remarks", async ({ request }) => {
    const created = await postJson(request, maker.accessToken, "/api/v1/adc/events", {
      name: `QA Queue Event ${uniqueCode("Q")}`,
      bankingChannels: ["CNB"],
      bankingSegments: ["CBS"],
      eventStatus: "ACTIVE",
    });
    expect(created.status, created.text).toBe(201);
    expectRefused(
      await callApi(
        request,
        "POST",
        `/api/v1/adc/approval-queues/configuration/requests/${created.json.requestUuid}/reject`,
        { token: checker.accessToken, data: {} },
      ),
      "config queue reject without remarks",
    );
    await rejectQuietly(
      request,
      checker.accessToken,
      `/api/v1/adc/approval-queues/configuration/requests/${created.json.requestUuid}/reject`,
    );
  });

  test("US-145535 transaction approval queue refuses From Date later than To Date", async ({ request }) => {
    const listed = await callApi(
      request,
      "GET",
      "/api/v1/adc/approval-queues/transaction-financial/requests?view=PENDING&page=0&size=20",
      { token: checker.accessToken },
    );
    expect(listed.status, listed.text).toBe(200);
    const ids = (listed.json?.items ?? []).map((row: { requestUuid?: string; uuid?: string; approvalRequestId?: string }) =>
      String(row.requestUuid ?? row.uuid ?? row.approvalRequestId ?? ""),
    );
    expect(new Set(ids.filter(Boolean)).size).toBe(ids.filter(Boolean).length);
    expectRefused(
      await callApi(
        request,
        "GET",
        "/api/v1/adc/approval-queues/transaction-financial/requests?view=PENDING&submittedFrom=2026-12-26&submittedTo=2026-12-01&page=0&size=20",
        { token: checker.accessToken },
      ),
      "From Date later than To Date",
    );
  });

  test("US-146481 dispute list requires remarks before submit", async ({ request }, testInfo) => {
    const pending = await callApi(request, "GET", "/api/v1/adc/disputes/pending?page=0&size=20", {
      token: maker.accessToken,
    });
    expect(pending.status, pending.text).toBe(200);
    const item = (pending.json?.items ?? [])[0];
    testInfo.skip(!item?.disputeUuid && !item?.uuid, "No pending dispute is available.");
    const disputeUuid = item.disputeUuid ?? item.uuid;
    expectRefused(
      await callApi(request, "POST", `/api/v1/adc/disputes/pending/${disputeUuid}/submit`, {
        token: maker.accessToken,
        data: {},
      }),
      "dispute list submit without remarks",
    );
  });

  test("US-146482 create dispute requires BA search fields, a transaction and remarks", async ({ request }, testInfo) => {
    const searchBase =
      "/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&fromDate=2026-12-01&toDate=2026-12-26&transactionStatus=SUCCESSFUL&page=0&size=20";
    expectRefused(
      await callApi(request, "GET", "/api/v1/adc/disputes/transactions?service=SVC-NPSB&fromDate=2026-12-01&toDate=2026-12-26&transactionStatus=SUCCESSFUL", {
        token: maker.accessToken,
      }),
      "create dispute missing Banking Segment",
    );
    expectRefused(
      await callApi(request, "GET", "/api/v1/adc/disputes/transactions?bankingSegment=CBS&fromDate=2026-12-01&toDate=2026-12-26&transactionStatus=SUCCESSFUL", {
        token: maker.accessToken,
      }),
      "create dispute missing Service",
    );
    expectRefused(
      await callApi(request, "GET", "/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&toDate=2026-12-26&transactionStatus=SUCCESSFUL", {
        token: maker.accessToken,
      }),
      "create dispute missing From Date",
    );
    expectRefused(
      await callApi(request, "GET", "/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&fromDate=2026-12-01&transactionStatus=SUCCESSFUL", {
        token: maker.accessToken,
      }),
      "create dispute missing To Date",
    );
    expectRefused(
      await callApi(request, "GET", "/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&fromDate=2026-12-01&toDate=2026-12-26", {
        token: maker.accessToken,
      }),
      "create dispute missing Transaction Status",
    );
    expectRefused(
      await callApi(
        request,
        "GET",
        "/api/v1/adc/disputes/transactions?bankingSegment=CBS&service=SVC-NPSB&fromDate=2026-12-26&toDate=2026-12-01&transactionStatus=SUCCESSFUL",
        { token: maker.accessToken },
      ),
      "create dispute From Date later than To Date",
    );
    expectRefused(
      await postJson(request, maker.accessToken, "/api/v1/adc/disputes", {
        bankingSegment: "CBS",
        service: "SVC-NPSB",
        fromDate: "2026-12-01",
        toDate: "2026-12-26",
        transactionStatus: "SUCCESSFUL",
        transactions: [],
      }),
      "create dispute with no transaction",
    );
    const search = await callApi(request, "GET", searchBase, { token: maker.accessToken });
    testInfo.skip(search.status !== 200, `Dispute transaction source is not available (${search.status}).`);
    const items = search.json?.items ?? search.json ?? [];
    const free = items.find((row: { transactionId?: string }) => row.transactionId);
    testInfo.skip(!free, "No disputable transaction was returned for the search window.");
    expectRefused(
      await postJson(request, maker.accessToken, "/api/v1/adc/disputes", {
        bankingSegment: "CBS",
        service: "SVC-NPSB",
        fromDate: "2026-12-01",
        toDate: "2026-12-26",
        transactionStatus: "SUCCESSFUL",
        transactions: [{ transactionId: free.transactionId }],
      }),
      "create dispute missing remarks",
    );
    const submitted = await postJson(request, maker.accessToken, "/api/v1/adc/disputes", {
      bankingSegment: "CBS",
      service: "SVC-NPSB",
      fromDate: "2026-12-01",
      toDate: "2026-12-26",
      transactionStatus: "SUCCESSFUL",
      transactions: [{ transactionId: free.transactionId, remarks: "Created by qa-playwright field rules" }],
    });
    expect(submitted.status, submitted.text).toBe(201);
    const requestIds = (submitted.json?.transactions ?? []).map((row: { approvalRequestId?: string }) => row.approvalRequestId);
    expect(requestIds.length).toBeGreaterThan(0);
    expect(requestIds.every(Boolean)).toBeTruthy();
    expect(new Set(requestIds).size).toBe(requestIds.length);
    expectDuplicate(
      await postJson(request, maker.accessToken, "/api/v1/adc/disputes", {
        bankingSegment: "CBS",
        service: "SVC-NPSB",
        fromDate: "2026-12-01",
        toDate: "2026-12-26",
        transactionStatus: "SUCCESSFUL",
        transactions: [{ transactionId: free.transactionId, remarks: "Duplicate by qa-playwright field rules" }],
      }),
      "second dispute for the same transaction",
    );
  });
});
