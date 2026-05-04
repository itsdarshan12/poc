sap.ui.define(
	[
		"cockpit/common/Messages",
		"cockpit/common/ConfigurationReader",
		"sap/ui/core/format/DateFormat",
		"cockpit/common/SharedConstants",
		"cockpit/common/DatacenterUtil",
		"cockpit/core/currentSubAccount",
		"cockpit/core/currentGlobalAccount",
		"cockpit/common/SupportInformation",
		"sap/base/Log",
		"sap/base/i18n/ResourceBundle",
	],
	function (
		Messages,
		ConfigurationReader,
		DateFormat,
		SharedConstants,
		DatacenterUtil,
		currentSubAccount,
		currentGlobalAccount,
		SupportInformation,
		Log,
		ResourceBundle,
	) {
		"use strict";

		/**
		 * @class Utility class for backend calls.
		 * @name cockpit.common.BackendUtil
		 * @constructor
		 * @description Constructor should not be used at all.
		 * @public
		 */
		return {
			/**
			 * Does an asynchronous backend ajax GET call.
			 *
			 * The result will be cached for the requested URL. Subsequent calls for the same URL will get the data from
			 * cache, as long as the cache entries timestamp is not older than the given maximum age.
			 *
			 * If a call for the same url is already ongoing, new requests will be hooked into the first call.
			 *
			 * @param {string} url to the backend, e.g. "/ajax/...."
			 * @param {number} [maximumCacheAge] defines maximum cache age in ms; default value is
			 *            configurable
			 * @return {Promise} The promise object wrapping call or cache
			 * @public
			 */
			fetchJSON: function (url, maximumCacheAge) {
				return this._fetchJson(url, maximumCacheAge);
			},

			/**
			 * Calls {@link #fetchJSON} but modifies the URL, it automatically appends "/ajax/currentDataCenter/" before the
			 * passed url. Where "currentDataCenter" needs to be present in the hash of the browser Url. If there is no
			 * datacenter in the browser Url this function will throw an error.
			 *
			 * @param {string} url to the backend, e.g. "getImportantJSONData/123". This url will be modified see
			 *            description
			 * @param {number} [maximumCacheAge] defines maximum cache age in ms; default value is
			 *            configurable
			 * @param {object} query key value pairs to append to the url
			 * @param {string} landscape denotes which region/landscape should be used in url for multiple orgs - optional
			 * @return {Promise} The promise object from call or cache
			 * @public
			 */
			fetchJSONForDC: function (url, maximumCacheAge, query, landscape) {
				return this.fetchJSON(this.createDCUrl(url, query, landscape), maximumCacheAge);
			},

			/**
			 * Does an asynchronous backend ajax GET call.
			 *
			 * The result will be cached for the requested URL. Subsequent calls for the same URL will get the data from
			 * cache, as long as the cache entries timestamp is not older than the given maximum age.
			 *
			 * If a call for the same url is already ongoing, new requests will be hooked into the first call.
			 *
			 * @param {string} url to the backend, e.g. "/ajax/...."
			 * @param {number} [maximumCacheAge] defines maximum cache age in ms; default value is
			 *            configurable
			 * @return {jQuery.Deferred} The promise object from call or cache
			 * @public
			 */
			getJSON: function (url, maximumCacheAge) {
				return this._getJson(url, true, maximumCacheAge);
			},

			/**
			 * Calls {@link #getJSON} but modifies the URL, it automatically appends "/ajax/currentDataCenter/" before the
			 * passed url. Where "currentDataCenter" needs to be present in the hash of the browser Url. If there is no
			 * datacenter in the browser Url this function will throw an error.
			 *
			 * @param {string} url to the backend, e.g. "getImportantJSONData/123". This url will be modified see
			 *            description
			 * @param {number} [maximumCacheAge] defines maximum cache age in ms; default value is
			 *            configurable
			 * @param {object} query key value pairs to append to the url
			 * @param {string} landscape denotes which region/landscape should be used in url for multiple orgs - optional
			 * @return {jQuery.Deferred} The promise object from call or cache
			 * @public
			 */
			getJSONForDC: function (url, maximumCacheAge, query, landscape) {
				return this.getJSON(this.createDCUrl(url, query, landscape), maximumCacheAge);
			},

			/**
			 * Returns a prepended Url with ajax and the datacenter "/ajax/currentDataCenter/" + givenUrl before the passed
			 * url. Where "currentDataCenter" needs to be present in the hash of the browser Url. If there is no datacenter
			 * in the browser Url this function will throw an error.
			 *
			 * @param {string} url to the backend, e.g. "getImportantJSONData/123". This url will be prepended.
			 * @param {object} query key value pairs to append to the url
			 * @param {string} landscape denotes which region/landscape should be used in url for multiple orgs - optional
			 * @return {string} The prepended url.
			 * @public
			 */
			createDCUrl: function (url, query, landscape) {
				const destinationSuffix = landscape || DatacenterUtil.getCurrentDatacenterName();
				this._validateDestinationSuffix(destinationSuffix);
				const subaccountId = currentSubAccount.getSubaccountId();
				const globalAccountId = (currentGlobalAccount.get() || {}).globalAccountGUID;
				const dcUrl = this.createDCUrlWithCustomDC(url, globalAccountId, destinationSuffix, subaccountId);
				if (!query) {
					return dcUrl;
				}
				return this._appendQuery(dcUrl, query);
			},

			/**
			 * Returns a prepended Url with ajax + givenUrl before the passed url.
			 *
			 * @param {string} url to the backend, e.g. "getImportantJSONData/123". This url will be prepended.
			 * @param {object} query key value pairs to append to the url
			 * @return {string} The prepended url.
			 * @public
			 */
			createUrl: function (url, query) {
				const destinationSuffix = DatacenterUtil.getCurrentDatacenterName();
				const subaccountId = currentSubAccount.getSubaccountId();

				if (subaccountId) {
					this._validateDestinationSuffix(destinationSuffix);
				}

				const globalAccountId = (currentGlobalAccount.get() || {}).globalAccountGUID;
				const newURL = destinationSuffix
					? this.createDCUrlWithCustomDC(url, globalAccountId, destinationSuffix, subaccountId)
					: this.createGlobalAccountPrefixedUrl(globalAccountId, url);
				if (!query) {
					return newURL;
				}
				return this._appendQuery(newURL, query);
			},

			_appendQuery: function (url, query) {
				const queryStr = this._toQueryString(query);
				if (queryStr.length === 0) {
					return url;
				}
				if (url.endsWith("/")) {
					url = url.slice(0, -1);
				}
				return url + queryStr;
			},

			_toQueryString: function (keyValuePairs) {
				const keys = Object.keys(keyValuePairs);
				if (keys.length === 0) {
					return "";
				}
				return (
					"?" +
					keys
						.map(function (key) {
							return key + "=" + keyValuePairs[key];
						})
						.join("&")
				);
			},

			/**
			 * Returns a prepended Url with ajax and the given datacenter "/ajax/currentDataCenter/" + givenUrl before the passed
			 * url an
			 */
			createDCUrlWithCustomDC: function (url, globalAccountId, region, subaccountId) {
				return this.createGlobalAccountPrefixedUrl(globalAccountId, region + "/" + subaccountId + "/" + url);
			},

			createGetSubaccountUrl: function (globalAccountId, subaccountId, dataCenter, withOrg) {
				const prefix = "getSubAccountNDM/";
				const url = prefix + globalAccountId + "/" + subaccountId + "?withOrganization=" + withOrg;

				return dataCenter && dataCenter.environment === SharedConstants.CF_ENVIRONMENT
					? this.createDCUrlWithCustomDC(url, globalAccountId, dataCenter.technicalKey, subaccountId)
					: this.createGlobalAccountPrefixedUrl(globalAccountId, url);
			},

			/**
			 * Creates a URL that is prefixed with "/ajax/" and the given Global Account GUID. If the GUID is falsy, only the
			 * "/ajax/" prefix is prepended to the URL.
			 */
			createGlobalAccountPrefixedUrl: function (globalAccountGuid, url) {
				return "/ajax/" + (!!globalAccountGuid ? globalAccountGuid + "/" : "") + url;
			},

			/**
			 * Convenience function that creates a URL that is prefixed with "/ajax/" and the GUID of the currently selected
			 * Global Account. If the GUID is falsy, only the "/ajax/" prefix is prepended to the URL.
			 */
			createCurrentGlobalAccountPrefixedUrl: function (url) {
				const globalAccountId = (currentGlobalAccount.get() || {}).globalAccountGUID;
				return this.createGlobalAccountPrefixedUrl(globalAccountId, url);
			},

			_validateDestinationSuffix: function (destinationSuffix) {
				if (!destinationSuffix) {
					throw new Error(
						"There is no current datacenter - " +
							"you are trying to access a datacenter before the user navigated into one",
					);
				}
				if (DatacenterUtil.getCurrentDatacenter()?.type?.toUpperCase() === "NEO") {
					throw new Error("Current datacenter is a Neo datacenter - a datacenter url is not required");
				}
			},

			/**
			 * Lets the browser download a file
			 *
			 * Internally, this creates a hidden iframe for the given URL and appends it to the documemnt body so that the
			 * browser's built-in download logic is triggered.
			 *
			 * @param {string} url to the file
			 * @param {Function} an optional callback function to be invoked
			 *        in case of an error.
			 * @public
			 */
			downloadFile: function (url, errorCallbackFn) {
				// http://stackoverflow.com/questions/3749231/download-file-using-javascript-jquery
				const hiddenIFrameID = "hiddenDownloader";
				let iframe = document.getElementById(hiddenIFrameID);

				if (iframe !== null) {
					iframe.src = url;
					return;
				}

				iframe = document.createElement("iframe");
				iframe.id = hiddenIFrameID;
				iframe.style.display = "none";
				iframe.sandbox = "allow-downloads allow-scripts";

				iframe.onerror = function () {
					if (errorCallbackFn) {
						const doc = this.contentDocument;
						const title = doc ? doc.title : "";
						errorCallbackFn(title);
					}
				};

				iframe.onload = function () {
					const doc = this.contentDocument;
					const title = doc ? doc.title : undefined;

					ResourceBundle.create({
						url: "/resources/cockpit/core/jsp-messages.properties",
						async: true,
					}).then(function (jspMessagesBundle) {
						const errorTitles = [
							jspMessagesBundle.getText("error404_title_XTIT"),
							jspMessagesBundle.getText("error40x_title_XTIT"),
							jspMessagesBundle.getText("error500_title_XTIT"),
						];

						if (errorCallbackFn && errorTitles.includes(title)) {
							errorCallbackFn(title);
						}
					});
				};
				document.body.appendChild(iframe);
				iframe.src = url;
			},

			/**
			 * Pure promise based ajax get call
			 *
			 * @private
			 *
			 * @param {string} url - The url to get
			 * @param {boolean} async
			 * @param {number} maximumCacheAge
			 *
			 * @returns {jQuery.Deferred} The jqXHR object from call or cache
			 */
			_getJson: function (url, async, maximumCacheAge) {
				const cache = this._cache;

				const cacheEntry = cache.get(url);
				if (cacheEntryValid(cacheEntry, maximumCacheAge)) {
					const deferred = jQuery.Deferred();

					if (async) {
						window.setTimeout(function () {
							deferred.resolve(cacheEntry.data, cacheEntry.textStatus, cacheEntry.jqXHR);
						}, 0);
					} else {
						deferred.resolve(cacheEntry.data, cacheEntry.textStatus, cacheEntry.jqXHR);
					}

					Log.debug(
						"Cache hit: " + url + ", age: " + (jQuery.now() - cacheEntry.timestamp),
						"",
						"cockpit.common.BackendUtil",
					);

					return deferred.promise();
				}

				let headers;
				// if we have an ETag for this URL, send it to the backend as "If-None-Match" header;
				// the backend may then shortcut to 304 (NOT_MODIFIED)
				if (cacheEntry !== undefined && cacheEntry.etag !== undefined) {
					headers = {};
					headers["If-None-Match"] = cacheEntry.etag;
				}
				const ajax = jQuery.ajax({
					url: url,
					type: "GET",
					async: async,
					contentType: "application/json",
					headers: headers,
				});

				const joined = ajax.then(
					function (data, textStatus, jqXHR) {
						// success: add to cache before returning to the client
						if (!!jqXHR && jqXHR.status === 304) {
							// special case: NOT_MODIFIED -> return existing cache entry but update cache timestamp
							cacheEntry.timestamp = jQuery.now();
							cache.put(url, cacheEntry);
							return new jQuery.Deferred()
								.resolve(cacheEntry.data, cacheEntry.textStatus, cacheEntry.jqXHR)
								.promise();
						}
						const newCacheEntry = {
							data: data,
							textStatus: textStatus,
							jqXHR: jqXHR,
							timestamp: jQuery.now(),
						};
						if (!!jqXHR && !!jqXHR.getResponseHeader("ETag")) {
							// save the ETag if one is found
							newCacheEntry.etag = jqXHR.getResponseHeader("ETag");
						}
						cache.put(url, newCacheEntry);
						return new jQuery.Deferred().resolve(data, textStatus, jqXHR).promise();
					},
					function (jqXHR, textStatus, errorThrown) {
						return new jQuery.Deferred().reject(jqXHR, textStatus, errorThrown).promise();
					},
				);

				joined.abort = function () {
					ajax.abort();
				};

				return joined;

				function cacheEntryValid(entry, maxCacheAge) {
					return maxCacheAge && entry && jQuery.now() - entry.timestamp <= maxCacheAge;
				}
			},

			_fetchJson: function (url, maximumCacheAge) {
				const cache = this._cache;

				const cacheEntry = cache.get(url);
				if (cacheEntryValid(cacheEntry, maximumCacheAge)) {
					Log.debug(
						"Cache hit: " + url + ", age: " + (Date.now() - cacheEntry.timestamp),
						"",
						"cockpit.common.BackendUtil",
					);
					return new Promise((resolve, reject) => {
						setTimeout(() => resolve(cacheEntry.data, cacheEntry.textStatus, cacheEntry.jqXHR), 0);
					});
				}

				let headers;
				// if we have an ETag for this URL, send it to the backend as "If-None-Match" header;
				// the backend may then shortcut to 304 (NOT_MODIFIED)
				if (cacheEntry !== undefined && cacheEntry.etag !== undefined) {
					headers = {};
					headers["If-None-Match"] = cacheEntry.etag;
				}
				const ajaxQuery = jQuery.ajax({
					url: url,
					type: "GET",
					async: true,
					contentType: "application/json",
					headers: headers,
				});

				const promise = new Promise(function (resolve, reject) {
					ajaxQuery.then(
						function (data, textStatus, jqXHR) {
							// success: add to cache before returning to the client
							if (!!jqXHR && jqXHR.status === 304) {
								// special case: NOT_MODIFIED -> return existing cache entry but update cache timestamp
								cacheEntry.timestamp = Date.now();
								cache.put(url, cacheEntry);
								resolve(cacheEntry.data, cacheEntry.textStatus, cacheEntry.jqXHR);
							} else {
								const newCacheEntry = {
									data: data,
									textStatus: textStatus,
									jqXHR: jqXHR,
									timestamp: Date.now(),
								};
								if (!!jqXHR && !!jqXHR.getResponseHeader("ETag")) {
									// save the ETag if one is found
									newCacheEntry.etag = jqXHR.getResponseHeader("ETag");
								}
								cache.put(url, newCacheEntry);
								resolve(data, textStatus, jqXHR);
							}
						},
						function (jqXHR, textStatus, errorThrown) {
							jqXHR.statusText = textStatus;
							jqXHR.errorThrown = errorThrown;
							reject(jqXHR);
						},
					);
				});

				function cacheEntryValid(entry, maxCacheAge) {
					return maxCacheAge && entry && Date.now() - entry.timestamp <= maxCacheAge;
				}
				promise.abort = function () {
					ajaxQuery.abort();
				};
				return promise;
			},

			resetCache: function (key) {
				this._cache.clear(key);
			},

			getSupportInformation: function (jqXHR) {
				const supportInformationHeader = jqXHR.getResponseHeader
					? jqXHR.getResponseHeader("X-Support-Information")
					: undefined;
				return supportInformationHeader ? JSON.parse(supportInformationHeader) : undefined;
			},

			/**
			 * Construct a human-readable error message for failed promises
			 *
			 * The "fail" handlers that are registered with jQuery.Deferred promises should use this to convert the
			 * information returned by the failed promise into a unified, human-readable message.
			 *
			 * Depending on the specific error, the result is a textual representation of the error status, e.g. "Internal
			 * Server Error (500)", "Forbidden (403)" or similar.
			 *
			 * Furthermore, there is specific logic to detect if the landscape is currently in maintenance and to provide a
			 * specific error message in that case. The returned message is then "SAP BTP is in maintenance.
			 * Expected end of maintenance at 17-Jan-2014 15:35" or similar.
			 *
			 * @param {jqXHR} jqXHR as provided in the handler function call
			 * @param {string} textStatus as provided in the handler function call
			 * @param {string} errorThrown as provided in the handler function call
			 * @returns {string} the human-readable message
			 *
			 * @public
			 */
			constructAjaxErrorMsg: function (jqXHR, textStatus, errorThrown) {
				// http://api.jquery.com/jQuery.ajax/ specifies that errorThrown will in these cases receive the textual
				// portion
				// of the HTTP status
				// assume that jqXHR.status === 0 means connection lost
				const supportInformation = this.getSupportInformation(jqXHR);
				const supportInformationText = this._createSupportInformationTextIfAvailable(supportInformation);

				if (jqXHR.status === 0) {
					return Messages.getText("BackendUtil_connectionLost_XMSG");
				} else if (jqXHR.status === 503) {
					if (jqXHR.getResponseHeader("SAP-Reason-Code") === "1001") {
						// maintenance mode
						const retryAfter = jqXHR.getResponseHeader("SAP-Retry-After");
						if (retryAfter) {
							const retryAfterFormatted = this.formatDateTimeForMaintenanceMessage(retryAfter);
							if (retryAfterFormatted) {
								return Messages.getText("BackendUtil_maintenance_end_YMSG", [
									retryAfterFormatted,
									ConfigurationReader.getCommunityUrl(),
								]);
							}
						}
						return Messages.getText("BackendUtil_maintenance_YMSG", [
							ConfigurationReader.getCommunityUrl(),
						]);
					}
				} else if (jqXHR.status === 500 && this.isHTML(errorThrown)) {
					const internalErrorServerText = Messages.getText("BackendUtil_internalError_XMSG");
					window.console.log(internalErrorServerText + supportInformationText);
					return internalErrorServerText;
				}
				const errorText = this._createErrorText(textStatus, errorThrown, jqXHR);
				window.console.log(errorText + supportInformationText);
				return errorText;
			},

			_createSupportInformationTextIfAvailable: function (supportInformation) {
				if (supportInformation) {
					return "\n\n" + SupportInformation.createSupportInformationText(supportInformation);
				}
				return "";
			},

			_createErrorText: function (textStatus, errorThrown, jqXHR) {
				/* For select HTTP response codes, construct a human-readable error message. */
				const httpResponseCodesToMessageKeys = {
					504: "Http_504_ErrorStripText_XMSG",
					502: "Http_502_ErrorStripText_XMSG",
				};
				const messageKeyForHttpCodeMaybe = httpResponseCodesToMessageKeys[jqXHR.status];
				if (messageKeyForHttpCodeMaybe) {
					return Messages.getText(messageKeyForHttpCodeMaybe);
				}
				/* For all other response codes, construct a simple fallback message. */
				const errMsg = textStatus === "error" ? errorThrown : textStatus;
				return errMsg + " (" + jqXHR.status + ")";
			},

			// second parameter is for testing
			formatDateTimeForMaintenanceMessage: function (retryAfter, currentTime) {
				// round up to the next full five minutes
				let milliseconds = parseFloat(retryAfter);
				const fiveMinuteModulo = milliseconds % (5 * 60 * 1000);
				if (fiveMinuteModulo > 0) {
					milliseconds = milliseconds + 5 * 60 * 1000 - fiveMinuteModulo;
				}
				const dateToEndOfMaintenance = new Date(milliseconds);
				const currentDate = currentTime ? new Date(currentTime) : new Date();
				if (milliseconds < currentDate.getTime()) {
					return undefined;
				}
				let dt;
				if (
					currentDate.getFullYear() === dateToEndOfMaintenance.getFullYear() &&
					currentDate.getMonth() === dateToEndOfMaintenance.getMonth() &&
					currentDate.getDay() === dateToEndOfMaintenance.getDay()
				) {
					dt = DateFormat.getDateTimeInstance(
						{
							pattern: "HH:mm",
						},
						new sap.ui.core.Locale("en_GB"),
					);
				} else {
					dt = DateFormat.getDateTimeInstance(
						{
							pattern: "dd MMM HH:mm",
						},
						new sap.ui.core.Locale("en_GB"),
					);
				}
				// show expected end in format hh:mm and add date only when not today
				return dt.format(dateToEndOfMaintenance);
			},

			isHTML: function (errorMsg) {
				if (jQuery.type(errorMsg) !== "string") {
					return false;
				}

				return !!errorMsg /* optimization for empty strings */ && !!errorMsg.match(/^.*<\s*html.*$/g);
			},
			_cache: (function () {
				const DefensiveCache = function () {
					let content = {}; // We are sure nothing but this function scope can modify this

					this.put = function (key, value) {
						if (typeof value !== "object" || value === null || jQuery.isArray(value)) {
							throw new Error("Only object type values supported.");
						}
						content[key] = jQuery.extend(true, {}, value);
					};

					this.get = function (key) {
						if (content[key] === undefined) {
							return undefined;
						}
						return jQuery.extend(true, {}, content[key]);
					};

					this.clear = function (key) {
						if (key) {
							delete content[key];
						} else {
							content = {};
						}
					};
				};

				return new DefensiveCache();
			})(),
		};
	},
	/* export= */ true,
);
