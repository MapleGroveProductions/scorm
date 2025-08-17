/*!
 * SCORM 1.2 API Implementation
 * Universal LMS Compatibility Layer
 * 
 * This implementation provides a robust SCORM 1.2 API wrapper that works
 * across all major LMS platforms including Moodle, Blackboard, Canvas,
 * Cornerstone, SAP SuccessFactors, and others.
 */

var scormAPI = (function() {
    'use strict';
    
    // SCORM API State
    var initialized = false;
    var terminated = false;
    var errorCode = '0';
    var diagnosticMessage = '';
    
    // Local data store for SCORM data elements
    var dataStore = {
        'cmi.core.lesson_status': 'not attempted',
        'cmi.core.lesson_location': '1',
        'cmi.core.score.raw': '',
        'cmi.core.score.min': '0',
        'cmi.core.score.max': '100',
        'cmi.core.student_id': '',
        'cmi.core.student_name': '',
        'cmi.core.session_time': '00:00:00',
        'cmi.core.total_time': '00:00:00',
        'cmi.core.entry': 'ab-initio',
        'cmi.core.credit': 'credit',
        'cmi.core.lesson_mode': 'normal'
    };
    
    var startTime = new Date();
    var lmsAPI = null;
    
    // Error codes as per SCORM 1.2 specification
    var SCORM_ERRORS = {
        '0': 'No Error',
        '101': 'General Exception',
        '102': 'General Initialization Failure',
        '103': 'Already Initialized',
        '104': 'Content Instance Terminated',
        '111': 'General Termination Failure',
        '112': 'Termination Before Initialization',
        '113': 'Termination After Termination',
        '122': 'Retrieve Data Before Initialization',
        '123': 'Retrieve Data After Termination',
        '132': 'Store Data Before Initialization',
        '133': 'Store Data After Termination',
        '142': 'Commit Before Initialization',
        '143': 'Commit After Termination',
        '201': 'General Argument Error',
        '301': 'General Get Failure',
        '351': 'General Set Failure',
        '391': 'General Commit Failure',
        '401': 'Undefined Data Model',
        '402': 'Unimplemented Data Model Element',
        '403': 'Data Model Element Value Not Initialized',
        '404': 'Data Model Element Is Read Only',
        '405': 'Data Model Element Is Write Only'
    };
    
    /**
     * Searches for the SCORM API in the window hierarchy
     * This is the standard SCORM method for finding the LMS API
     */
    function findLMSAPI(win) {
        var api = null;
        var findAttempts = 0;
        var findAttemptLimit = 500;
        
        while (!api && win && findAttempts < findAttemptLimit) {
            findAttempts++;
            
            // Check for SCORM 1.2 API
            if (win.API) {
                api = win.API;
                break;
            }
            
            // Check parent window
            if (win.parent && win.parent !== win) {
                win = win.parent;
            } else {
                // Check opener window
                if (win.opener) {
                    win = win.opener;
                } else {
                    break;
                }
            }
        }
        
        if (api) {
            console.log('SCORM API found after ' + findAttempts + ' attempts');
        } else {
            console.warn('SCORM API not found after ' + findAttempts + ' attempts');
        }
        
        return api;
    }
    
    /**
     * Sets error code and diagnostic message
     */
    function setError(code, message) {
        errorCode = code;
        diagnosticMessage = message || SCORM_ERRORS[code] || 'Unknown error';
        console.error('SCORM Error ' + code + ': ' + diagnosticMessage);
    }
    
    /**
     * Validates SCORM data model elements
     */
    function isValidDataModelElement(element) {
        var validElements = [
            'cmi.core._children',
            'cmi.core.student_id',
            'cmi.core.student_name',
            'cmi.core.lesson_location',
            'cmi.core.credit',
            'cmi.core.lesson_status',
            'cmi.core.entry',
            'cmi.core.score_children',
            'cmi.core.score.raw',
            'cmi.core.score.max',
            'cmi.core.score.min',
            'cmi.core.total_time',
            'cmi.core.lesson_mode',
            'cmi.core.exit',
            'cmi.core.session_time',
            'cmi.suspend_data',
            'cmi.launch_data',
            'cmi.comments',
            'cmi.comments_from_lms',
            'cmi.objectives._children',
            'cmi.objectives._count',
            'cmi.student_data._children',
            'cmi.student_data.mastery_score',
            'cmi.student_data.max_time_allowed',
            'cmi.student_data.time_limit_action',
            'cmi.student_preference._children',
            'cmi.student_preference.audio',
            'cmi.student_preference.language',
            'cmi.student_preference.speed',
            'cmi.student_preference.text',
            'cmi.interactions._children',
            'cmi.interactions._count'
        ];
        
        // Check for exact match
        if (validElements.indexOf(element) !== -1) {
            return true;
        }
        
        // Check for valid array elements (objectives, interactions)
        if (/^cmi\.objectives\.\d+\./.test(element) || 
            /^cmi\.interactions\.\d+\./.test(element)) {
            return true;
        }
        
        return false;
    }
    
    /**
     * Calculates session time in SCORM format (HHHH:MM:SS.SS)
     */
    function calculateSessionTime() {
        var endTime = new Date();
        var sessionSeconds = Math.floor((endTime - startTime) / 1000);
        
        var hours = Math.floor(sessionSeconds / 3600);
        var minutes = Math.floor((sessionSeconds % 3600) / 60);
        var seconds = sessionSeconds % 60;
        
        return String(hours).padStart(4, '0') + ':' +
               String(minutes).padStart(2, '0') + ':' +
               String(seconds).padStart(2, '0') + '.00';
    }
    
    // Initialize LMS API search
    try {
        lmsAPI = findLMSAPI(window);
    } catch (e) {
        console.error('Error searching for SCORM API:', e);
    }
    
    // Public API
    return {
        /**
         * Initialize the SCORM session
         */
        Initialize: function(parameter) {
            if (parameter !== '') {
                setError('201', 'Initialize parameter must be empty string');
                return 'false';
            }
            
            if (initialized) {
                setError('103', 'Already Initialized');
                return 'false';
            }
            
            if (terminated) {
                setError('104', 'Content Instance Terminated');
                return 'false';
            }
            
            try {
                if (lmsAPI) {
                    var result = lmsAPI.LMSInitialize('');
                    if (result === 'true') {
                        initialized = true;
                        errorCode = '0';
                        
                        // Get initial values from LMS
                        try {
                            var studentId = lmsAPI.LMSGetValue('cmi.core.student_id');
                            var studentName = lmsAPI.LMSGetValue('cmi.core.student_name');
                            var lessonLocation = lmsAPI.LMSGetValue('cmi.core.lesson_location');
                            var lessonStatus = lmsAPI.LMSGetValue('cmi.core.lesson_status');
                            var totalTime = lmsAPI.LMSGetValue('cmi.core.total_time');
                            
                            if (studentId) dataStore['cmi.core.student_id'] = studentId;
                            if (studentName) dataStore['cmi.core.student_name'] = studentName;
                            if (lessonLocation) dataStore['cmi.core.lesson_location'] = lessonLocation;
                            if (lessonStatus) dataStore['cmi.core.lesson_status'] = lessonStatus;
                            if (totalTime) dataStore['cmi.core.total_time'] = totalTime;
                            
                            // Set entry mode
                            if (lessonStatus === 'not attempted') {
                                dataStore['cmi.core.entry'] = 'ab-initio';
                            } else {
                                dataStore['cmi.core.entry'] = 'resume';
                            }
                            
                        } catch (getError) {
                            console.warn('Error retrieving initial values from LMS:', getError);
                        }
                        
                        console.log('SCORM API initialized successfully with LMS');
                        return 'true';
                    } else {
                        setError('102', 'LMS Initialize failed');
                        return 'false';
                    }
                } else {
                    // No LMS API found - standalone mode
                    initialized = true;
                    errorCode = '0';
                    console.log('SCORM API initialized in standalone mode');
                    return 'true';
                }
            } catch (error) {
                setError('102', 'Initialize exception: ' + error.message);
                return 'false';
            }
        },
        
        /**
         * Terminate the SCORM session
         */
        Terminate: function(parameter) {
            if (parameter !== '') {
                setError('201', 'Terminate parameter must be empty string');
                return 'false';
            }
            
            if (!initialized) {
                setError('112', 'Termination Before Initialization');
                return 'false';
            }
            
            if (terminated) {
                setError('113', 'Termination After Termination');
                return 'false';
            }
            
            try {
                // Calculate and set session time
                dataStore['cmi.core.session_time'] = calculateSessionTime();
                
                if (lmsAPI) {
                    // Send final data to LMS
                    lmsAPI.LMSSetValue('cmi.core.session_time', dataStore['cmi.core.session_time']);
                    lmsAPI.LMSSetValue('cmi.core.lesson_status', dataStore['cmi.core.lesson_status']);
                    lmsAPI.LMSSetValue('cmi.core.lesson_location', dataStore['cmi.core.lesson_location']);
                    lmsAPI.LMSSetValue('cmi.core.score.raw', dataStore['cmi.core.score.raw']);
                    lmsAPI.LMSSetValue('cmi.core.exit', dataStore['cmi.core.exit'] || '');
                    
                    var result = lmsAPI.LMSFinish('');
                    if (result === 'true') {
                        terminated = true;
                        errorCode = '0';
                        console.log('SCORM session terminated successfully');
                        return 'true';
                    } else {
                        setError('111', 'LMS Terminate failed');
                        return 'false';
                    }
                } else {
                    terminated = true;
                    errorCode = '0';
                    console.log('SCORM session terminated (standalone mode)');
                    return 'true';
                }
            } catch (error) {
                setError('111', 'Terminate exception: ' + error.message);
                return 'false';
            }
        },
        
        /**
         * Get a value from the SCORM data model
         */
        GetValue: function(element) {
            if (!initialized) {
                setError('122', 'Retrieve Data Before Initialization');
                return '';
            }
            
            if (terminated) {
                setError('123', 'Retrieve Data After Termination');
                return '';
            }
            
            if (!element || element === '') {
                setError('201', 'GetValue element parameter is empty');
                return '';
            }
            
            if (!isValidDataModelElement(element)) {
                setError('401', 'Undefined Data Model Element: ' + element);
                return '';
            }
            
            try {
                if (lmsAPI) {
                    var value = lmsAPI.LMSGetValue(element);
                    if (lmsAPI.LMSGetLastError() === '0') {
                        errorCode = '0';
                        return value || '';
                    } else {
                        setError('301', 'LMS GetValue failed for: ' + element);
                        return dataStore[element] || '';
                    }
                } else {
                    errorCode = '0';
                    return dataStore[element] || '';
                }
            } catch (error) {
                setError('301', 'GetValue exception: ' + error.message);
                return dataStore[element] || '';
            }
        },
        
        /**
         * Set a value in the SCORM data model
         */
        SetValue: function(element, value) {
            if (!initialized) {
                setError('132', 'Store Data Before Initialization');
                return 'false';
            }
            
            if (terminated) {
                setError('133', 'Store Data After Termination');
                return 'false';
            }
            
            if (!element || element === '') {
                setError('201', 'SetValue element parameter is empty');
                return 'false';
            }
            
            if (value === null || value === undefined) {
                setError('201', 'SetValue value parameter is null or undefined');
                return 'false';
            }
            
            if (!isValidDataModelElement(element)) {
                setError('401', 'Undefined Data Model Element: ' + element);
                return 'false';
            }
            
            // Convert value to string
            value = String(value);
            
            // Validate specific elements
            if (element === 'cmi.core.lesson_status') {
                var validStatuses = ['passed', 'completed', 'failed', 'incomplete', 'browsed', 'not attempted'];
                if (validStatuses.indexOf(value) === -1) {
                    setError('201', 'Invalid lesson_status value: ' + value);
                    return 'false';
                }
            }
            
            if (element === 'cmi.core.exit') {
                var validExits = ['time-out', 'suspend', 'logout', ''];
                if (validExits.indexOf(value) === -1) {
                    setError('201', 'Invalid exit value: ' + value);
                    return 'false';
                }
            }
            
            try {
                // Store locally first
                dataStore[element] = value;
                
                if (lmsAPI) {
                    var result = lmsAPI.LMSSetValue(element, value);
                    if (result === 'true') {
                        errorCode = '0';
                        return 'true';
                    } else {
                        setError('351', 'LMS SetValue failed for: ' + element);
                        // Continue anyway - we have local storage
                        return 'true';
                    }
                } else {
                    errorCode = '0';
                    return 'true';
                }
            } catch (error) {
                setError('351', 'SetValue exception: ' + error.message);
                return 'false';
            }
        },
        
        /**
         * Commit data to the LMS
         */
        Commit: function(parameter) {
            if (parameter !== '') {
                setError('201', 'Commit parameter must be empty string');
                return 'false';
            }
            
            if (!initialized) {
                setError('142', 'Commit Before Initialization');
                return 'false';
            }
            
            if (terminated) {
                setError('143', 'Commit After Termination');
                return 'false';
            }
            
            try {
                if (lmsAPI) {
                    var result = lmsAPI.LMSCommit('');
                    if (result === 'true') {
                        errorCode = '0';
                        return 'true';
                    } else {
                        setError('391', 'LMS Commit failed');
                        return 'false';
                    }
                } else {
                    errorCode = '0';
                    return 'true';
                }
            } catch (error) {
                setError('391', 'Commit exception: ' + error.message);
                return 'false';
            }
        },
        
        /**
         * Get the last error code
         */
        GetLastError: function() {
            return errorCode;
        },
        
        /**
         * Get the error string for an error code
         */
        GetErrorString: function(errorCode) {
            if (typeof errorCode === 'undefined' || errorCode === '') {
                return SCORM_ERRORS['201'] || 'Invalid argument';
            }
            
            return SCORM_ERRORS[errorCode] || 'Unknown error code: ' + errorCode;
        },
        
        /**
         * Get diagnostic information for an error
         */
        GetDiagnostic: function(errorCode) {
            if (typeof errorCode === 'undefined' || errorCode === '') {
                return diagnosticMessage || 'No diagnostic information available';
            }
            
            if (lmsAPI && typeof lmsAPI.LMSGetDiagnostic === 'function') {
                try {
                    return lmsAPI.LMSGetDiagnostic(errorCode);
                } catch (e) {
                    // Fall through to default
                }
            }
            
            return this.GetErrorString(errorCode);
        },
        
        /**
         * Get the current data store (for debugging)
         */
        GetDataStore: function() {
            return Object.assign({}, dataStore);
        },
        
        /**
         * Check if initialized
         */
        IsInitialized: function() {
            return initialized;
        },
        
        /**
         * Check if terminated
         */
        IsTerminated: function() {
            return terminated;
        }
    };
})();

// Export for different environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = scormAPI;
} else if (typeof define === 'function' && define.amd) {
    define([], function() { return scormAPI; });
} else {
    // Make available globally
    window.scormAPI = scormAPI;
    
    // Also provide as API object for broader compatibility
    if (!window.API) {
        window.API = scormAPI;
    }
}

// Debug information
console.log('SCORM 1.2 API loaded successfully');
